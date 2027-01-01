import ExpoModulesCore
import UIKit

struct PlayOptions: Record {
  @Field var uri: String = ""
  @Field var key: String?
  @Field var title: String?
  @Field var urls: [String] = []
  @Field var labels: [String] = []
  @Field var quality: Int = 0
  @Field var startPermille: Int = 0
}

public class MirtvModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Mirtv")

    // Çentiğin ve alt çubuğun kapladığı kenarlar.
    AsyncFunction("insets") { () -> [String: Double] in
      let window = UIApplication.shared.connectedScenes
        .compactMap { $0 as? UIWindowScene }
        .flatMap { $0.windows }
        .first { $0.isKeyWindow }
      let insets = window?.safeAreaInsets ?? .zero
      return [
        "top": Double(insets.top), "bottom": Double(insets.bottom),
        "left": Double(insets.left), "right": Double(insets.right),
      ]
    }.runOnQueue(.main)

    // Oynatıcı kapanınca sonuçlanır.
    AsyncFunction("play") { (options: PlayOptions, promise: Promise) in
      guard let url = URL(string: options.uri),
        let presenter = self.appContext?.utilities?.currentViewController()
      else {
        promise.resolve(nil)
        return
      }
      let player = PlayerViewController(url: url, options: options)
      player.onClose = { promise.resolve(nil) }
      player.modalPresentationStyle = .fullScreen
      presenter.present(player, animated: true)
    }.runOnQueue(.main)

    Function("takeProgress") { () -> String? in
      let value = UserDefaults.standard.string(forKey: PlayerViewController.pendingKey)
      UserDefaults.standard.removeObject(forKey: PlayerViewController.pendingKey)
      return value
    }
  }
}
