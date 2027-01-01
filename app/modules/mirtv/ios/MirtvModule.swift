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
