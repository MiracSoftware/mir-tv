package expo.modules.mirtv

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.provider.Settings
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.ViewConfiguration
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.dynamicanimation.animation.DynamicAnimation
import androidx.dynamicanimation.animation.SpringAnimation
import androidx.dynamicanimation.animation.SpringForce
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sign

/**
 * Yüzen hap menü. Gösterge parmağı birebir izler, uçlarda lastik gibi direnir; bırakınca
 * parmağın hızıyla gideceği yere yaylanır. Yay her an yakalanıp yönü değiştirilebilir.
 */
@SuppressLint("ViewConstructor")
class PillTabBarView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true

  private val onSelect by EventDispatcher()
  private val density = context.resources.displayMetrics.density
  private fun dp(value: Int) = (value * density).roundToInt()

  private val indicator = View(context).apply {
    background = rounded(Color.parseColor("#3A3A40"))
  }
  private val row = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL }
  private val content = FrameLayout(context).apply {
    background = rounded(Color.parseColor("#EE1C1C1F")).apply {
      setStroke(dp(1), Color.parseColor("#22FFFFFF"))
    }
    elevation = 12 * density
    addView(indicator, FrameLayout.LayoutParams(0, LayoutParams.MATCH_PARENT))
    addView(row, FrameLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    setPadding(dp(5), dp(5), dp(5), dp(5))
  }

  private var labels: List<String> = emptyList()
  private var selected = 0
  private var hovered = 0
  private var grab = 0f
  private var downX = 0f
  private var downY = 0f
  private val slop = ViewConfiguration.get(context).scaledTouchSlop
  private var tracker: VelocityTracker? = null
  private val spring = SpringAnimation(indicator, DynamicAnimation.TRANSLATION_X).apply {
    spring = SpringForce().apply { stiffness = 500f }
  }

  init {
    addView(content, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    clipChildren = false
    clipToPadding = false
  }

  private fun rounded(color: Int) = GradientDrawable().apply {
    setColor(color)
    cornerRadius = 100 * density
  }

  private val itemWidth: Float
    get() = if (labels.isEmpty()) 0f else row.width.toFloat() / labels.size

  fun setItems(next: List<String>) {
    if (next == labels) return
    labels = next
    row.removeAllViews()
    next.forEachIndexed { index, label ->
      val item = TextView(context).apply {
        text = label
        textSize = 14f
        gravity = Gravity.CENTER
        isFocusable = true
        isClickable = true
        // Erişilebilirlik araçları ve klavye için; dokunma aşağıda işlenir.
        setOnClickListener { choose(index, 0f) }
      }
      row.addView(item, LinearLayout.LayoutParams(0, LayoutParams.MATCH_PARENT, 1f))
    }
    paint(selected)
  }

  fun select(index: Int) {
    if (index == selected) return
    selected = index
    moveTo(index, 0f)
    paint(index)
  }

  private fun paint(active: Int) {
    for (i in 0 until row.childCount) {
      val item = row.getChildAt(i) as TextView
      item.setTextColor(Color.parseColor(if (i == active) "#FFB23E" else "#A1A1A8"))
      item.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
      item.isSelected = i == active
    }
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    super.onLayout(changed, l, t, r, b)
    val width = itemWidth.roundToInt()
    if (width > 0 && indicator.layoutParams.width != width) {
      indicator.layoutParams = indicator.layoutParams.also { it.width = width }
      post {
        spring.cancel()
        indicator.translationX = selected * itemWidth
        requestLayout()
      }
    } else if (width > 0 && tracker == null && !spring.isRunning) {
      indicator.translationX = selected * itemWidth
    }
  }

  private val reducedMotion: Boolean
    get() = Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f

  private fun moveTo(index: Int, velocity: Float) {
    springTo(index * itemWidth, velocity)
  }

  private fun springTo(target: Float, velocity: Float) {
    if (reducedMotion) {
      spring.cancel()
      indicator.translationX = target
      return
    }
    // Yalnızca fırlatıldıysa hafif seker.
    spring.spring.dampingRatio = if (abs(velocity) > 300 * density) 0.8f else 1f
    if (velocity != 0f) spring.setStartVelocity(velocity)
    spring.animateToFinalPosition(target)
  }

  private fun choose(index: Int, velocity: Float) {
    val changed = index != selected
    selected = index
    moveTo(index, velocity)
    paint(index)
    if (changed) onSelect(mapOf("index" to index))
  }

  private fun clamp(x: Float): Float {
    val max = (labels.size - 1) * itemWidth
    val over = if (x < 0) x else if (x > max) x - max else return x
    val resisted = sign(over) * (abs(over) * itemWidth * 0.55f) / (itemWidth + 0.55f * abs(over))
    return (if (over < 0) 0f else max) + resisted
  }

  private fun hover(position: Float) {
    val next = (position / itemWidth).roundToInt().coerceIn(0, labels.size - 1)
    if (next != hovered) {
      hovered = next
      performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
      paint(next)
    }
  }

  override fun onInterceptTouchEvent(event: MotionEvent) = true

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (labels.isEmpty() || itemWidth <= 0f) return false
    val x = event.x - content.paddingLeft
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        downX = event.x
        downY = event.y
        tracker = VelocityTracker.obtain().apply { addMovement(event) }
        val offset = x - indicator.translationX
        hovered = selected
        // Gösterge tutulduysa tutulduğu noktayı korur; başka yere basıldıysa oraya koşar.
        if (offset in 0f..itemWidth) {
          spring.cancel()
          grab = offset
        } else {
          grab = itemWidth / 2
          springTo(clamp(x - grab), 0f)
          hover(x - grab)
        }
      }
      MotionEvent.ACTION_MOVE -> {
        tracker?.addMovement(event)
        val dx = abs(event.x - downX)
        if (dx > slop && dx > abs(event.y - downY)) parent?.requestDisallowInterceptTouchEvent(true)
        spring.cancel()
        indicator.translationX = clamp(x - grab)
        hover(indicator.translationX)
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        parent?.requestDisallowInterceptTouchEvent(false)
        tracker?.addMovement(event)
        tracker?.computeCurrentVelocity(1000)
        val velocity = tracker?.xVelocity ?: 0f
        tracker?.recycle()
        tracker = null
        if (event.actionMasked == MotionEvent.ACTION_CANCEL) {
          moveTo(selected, 0f)
          paint(selected)
        } else {
          // Hız ileriye yansıtılır: fırlatılan gösterge bir sonraki sekmeye gidebilir.
          val projected = (x - grab) + velocity * 0.12f
          choose((projected / itemWidth).roundToInt().coerceIn(0, labels.size - 1), velocity)
        }
      }
    }
    return true
  }
}
