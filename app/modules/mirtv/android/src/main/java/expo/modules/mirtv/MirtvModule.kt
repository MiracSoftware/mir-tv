package expo.modules.mirtv

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.WindowInsets
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

private const val PLAY_CODE = 5150

class PlayOptions : Record {
  @Field var uri: String = ""
  @Field var key: String? = null
  @Field var title: String? = null
  @Field var urls: List<String> = emptyList()
  @Field var labels: List<String> = emptyList()
  @Field var quality: Int = 0
  @Field var startPermille: Int = 0
}

class MirtvModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private var playing: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("Mirtv")

    // Yüzen, sürüklenebilen alt menü.
    View(PillTabBarView::class) {
      Events("onSelect")
      Prop("items") { view: PillTabBarView, items: List<String> -> view.setItems(items) }
      Prop("selected") { view: PillTabBarView, index: Int -> view.select(index) }
    }

    // Sistem çubuklarının ve çentiğin kapladığı kenarlar.
    AsyncFunction("insets") {
      val density = context.resources.displayMetrics.density
      val insets = appContext.currentActivity?.window?.decorView?.rootWindowInsets
        ?.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
      mapOf(
        "top" to (insets?.top ?: 0) / density,
        "bottom" to (insets?.bottom ?: 0) / density,
        "left" to (insets?.left ?: 0) / density,
        "right" to (insets?.right ?: 0) / density
      )
    }

    // Oynatıcı kapanınca sonuçlanır.
    AsyncFunction("play") { options: PlayOptions, promise: Promise ->
      val intent = Intent(context, PlayerActivity::class.java)
        .setData(Uri.parse(options.uri))
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        .putExtra("key", options.key)
        .putExtra("title", options.title)
        .putExtra("startPermille", options.startPermille)
      if (options.urls.isNotEmpty()) {
        intent.putStringArrayListExtra("urls", ArrayList(options.urls))
        intent.putStringArrayListExtra("labels", ArrayList(options.labels))
        intent.putExtra("quality", options.quality)
      }
      playing?.resolve(null)
      playing = promise
      appContext.throwingActivity.startActivityForResult(intent, PLAY_CODE)
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode == PLAY_CODE) {
        playing?.resolve(null)
        playing = null
      }
    }

    Function("takeProgress") {
      val prefs = context.getSharedPreferences("mirtv_player", Context.MODE_PRIVATE)
      val value = prefs.getString("pending", null)
      if (value != null) prefs.edit().remove("pending").apply()
      value
    }

    // Eski (React öncesi) sürümün kayıtları; bir kez okunup silinir.
    Function("takeLegacyData") {
      val prefs = context.getSharedPreferences("store", Context.MODE_PRIVATE)
      val recent = prefs.getString("recent", null)
      val list = prefs.getString("list", null)
      prefs.edit().clear().apply()
      mapOf("recent" to recent, "list" to list)
    }

    Function("download") { key: String, url: String, title: String, path: String ->
      Downloads.start(context, key, url, title, path, "video/mp4")
    }

    Function("downloadUpdate") { url: String, fileName: String ->
      Downloads.startUpdate(context, "__update", url, fileName)
    }

    Function("downloadState") { key: String ->
      Downloads.state(context, key)?.let { state ->
        mapOf(
          "done" to state.done,
          "failed" to state.failed,
          "percent" to state.percent,
          "uri" to if (state.done) Downloads.file(context, key)?.toString() else null
        )
      }
    }

    Function("removeDownload") { key: String ->
      Downloads.remove(context, key)
    }

    // Sistemin kurulum ekranını açar; kurulumu kullanıcı onaylar.
    Function("installUpdate") {
      val file = Downloads.file(context, "__update")
      if (file != null) {
        context.startActivity(
          Intent(Intent.ACTION_VIEW)
            .setDataAndType(file, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
      file != null
    }
  }
}
