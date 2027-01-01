import AVFoundation
import CoreImage
import UIKit

private let accent = UIColor(red: 1.0, green: 0.698, blue: 0.243, alpha: 1)
private let onAccent = UIColor(red: 0.137, green: 0.082, blue: 0, alpha: 1)
private let card = UIColor(red: 0.071, green: 0.071, blue: 0.078, alpha: 0.94)
private let card2 = UIColor(red: 0.11, green: 0.11, blue: 0.125, alpha: 1)
private let ink = UIColor(red: 0.949, green: 0.941, blue: 0.918, alpha: 1)

/// Görüntü ayarları; kare işleyen arka plan kuyruğu da okuduğu için kilitli.
final class ImageSettings: @unchecked Sendable {
  private let lock = NSLock()
  /// doygunluk, kontrast, parlaklık (yüzde)
  private var stored: [Int] = [100, 100, 100]
  private var showOriginal = false

  var values: [Int] {
    get { lock.lock(); defer { lock.unlock() }; return stored }
    set { lock.lock(); stored = newValue; lock.unlock() }
  }

  var comparing: Bool {
    get { lock.lock(); defer { lock.unlock() }; return showOriginal }
    set { lock.lock(); showOriginal = newValue; lock.unlock() }
  }

  /// Android sürümündeki renk matrisinin aynısı, sRGB değerleri üzerinde.
  func apply(to source: CIImage) -> CIImage {
    let v = values
    if comparing || v == [100, 100, 100] { return source }
    guard let srgb = CGColorSpace(name: CGColorSpace.sRGB) else { return source }

    let s = CGFloat(v[0]) / 100
    let c = CGFloat(v[1]) / 100
    let b = CGFloat(v[2]) / 100
    let r = 0.213 * (1 - s)
    let g = 0.715 * (1 - s)
    let bl = 0.072 * (1 - s)
    let k = c * b
    let shift = 0.5 * (1 - c) * b

    let encoded = source.matchedFromWorkingSpace(to: srgb) ?? source
    let adjusted = encoded
      .applyingFilter("CIColorMatrix", parameters: [
        "inputRVector": CIVector(x: (r + s) * k, y: g * k, z: bl * k, w: 0),
        "inputGVector": CIVector(x: r * k, y: (g + s) * k, z: bl * k, w: 0),
        "inputBVector": CIVector(x: r * k, y: g * k, z: (bl + s) * k, w: 0),
        "inputBiasVector": CIVector(x: shift, y: shift, z: shift, w: 0),
      ])
      .applyingFilter("CIColorClamp")
    return adjusted.matchedToWorkingSpace(from: srgb) ?? adjusted
  }
}

private final class VideoView: UIView {
  override class var layerClass: AnyClass { AVPlayerLayer.self }
  var playerLayer: AVPlayerLayer { layer as! AVPlayerLayer }
}

final class PlayerViewController: UIViewController {
  static let pendingKey = "mirtv.pending"
  private static let imageKey = "mirtv.image"
  private static let presets = [[100, 100, 100], [125, 112, 102], [160, 118, 108]]
  private static let presetNames = ["Orijinal", "Sinema", "Canlı"]
  private static let sliderNames = ["Doygunluk", "Kontrast", "Parlaklık"]
  private static let minimums: [Float] = [50, 100, 80]
  private static let maximums: [Float] = [200, 150, 140]
  private static let speeds: [Float] = [0.5, 0.75, 1, 1.25, 1.5, 2]

  var onClose: (() -> Void)?

  private var url: URL
  private let options: PlayOptions
  private let settings = ImageSettings()
  private let player = AVPlayer()
  private let videoView = VideoView()
  private var quality: Int
  private var speed: Float = 1
  private var wantsPlay = true
  private var isHDR = false
  private var composition: AVVideoComposition?
  private var loadTask: Task<Void, Never>?
  private var statusObservation: NSKeyValueObservation?
  private var controlObservation: NSKeyValueObservation?
  private var timeObserver: Any?
  private var scrubbing = false

  private let controls = UIStackView()
  private let panel = UIStackView()
  private let status = UILabel()
  private let slider = UISlider()
  private let timeLabel = UILabel()
  private lazy var playButton = pill("❚❚", selected: true)
  private lazy var speedButton = pill("1x")
  private lazy var qualityButton = pill("")
  private var presetButtons: [UIButton] = []
  private var imageSliders: [UISlider] = []
  private var imageLabels: [UILabel] = []
  private let hdrNote = UILabel()
  private let adjustments = UIStackView()

  init(url: URL, options: PlayOptions) {
    self.url = url
    self.options = options
    self.quality = options.quality
    super.init(nibName: nil, bundle: nil)
    if let saved = UserDefaults.standard.array(forKey: Self.imageKey) as? [Int], saved.count == 3 {
      settings.values = saved
    }
  }

  required init?(coder: NSCoder) { fatalError("storyboard kullanılmıyor") }

  override var prefersStatusBarHidden: Bool { true }
  override var prefersHomeIndicatorAutoHidden: Bool { true }
  override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .allButUpsideDown }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .black
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)
    try? AVAudioSession.sharedInstance().setActive(true)
    buildViews()
    observe()
    let start = options.startPermille
    load(url, at: nil, permille: start)
    NotificationCenter.default.addObserver(
      self, selector: #selector(enteredBackground),
      name: UIApplication.didEnterBackgroundNotification, object: nil)
  }

  override func viewWillAppear(_ animated: Bool) {
    super.viewWillAppear(animated)
    UIApplication.shared.isIdleTimerDisabled = true
  }

  override func viewDidDisappear(_ animated: Bool) {
    super.viewDidDisappear(animated)
    // Üstüne seçim menüsü açıldığında değil, yalnızca kapanırken.
    guard isBeingDismissed else { return }
    saveProgress()
    UIApplication.shared.isIdleTimerDisabled = false
    loadTask?.cancel()
    player.pause()
    if let timeObserver { player.removeTimeObserver(timeObserver) }
    timeObserver = nil
    statusObservation = nil
    controlObservation = nil
    player.replaceCurrentItem(with: nil)
    NotificationCenter.default.removeObserver(self)
    onClose?()
    onClose = nil
  }

  // MARK: - Oynatma

  private func load(_ source: URL, at time: CMTime?, permille: Int) {
    loadTask?.cancel()
    status.text = "Yükleniyor…"
    status.isHidden = false
    let asset = AVURLAsset(url: source)
    let settings = self.settings
    loadTask = Task { [weak self] in
      let hdrTracks = (try? await asset.loadTracks(withMediaCharacteristic: .containsHDRVideo)) ?? []
      var made: AVVideoComposition?
      // HDR video bozulmasın diye filtre uygulanmadan gösterilir.
      if hdrTracks.isEmpty {
        made = try? await AVVideoComposition.videoComposition(
          with: asset,
          applyingCIFiltersWithHandler: { request in
            let output = settings.apply(to: request.sourceImage.clampedToExtent())
            request.finish(with: output.cropped(to: request.sourceImage.extent), context: nil)
          })
      }
      let duration = (try? await asset.load(.duration)) ?? .zero
      guard let self, !Task.isCancelled else { return }
      self.isHDR = !hdrTracks.isEmpty
      self.composition = made
      self.updatePanelMode()
      let item = AVPlayerItem(asset: asset)
      item.videoComposition = made
      self.statusObservation = item.observe(\.status) { [weak self] item, _ in
        DispatchQueue.main.async { self?.itemChanged(item) }
      }
      self.player.replaceCurrentItem(with: item)
      var target = time
      if target == nil, permille > 0, duration.seconds.isFinite, duration.seconds > 0 {
        target = CMTime(seconds: duration.seconds * Double(permille) / 1000, preferredTimescale: 600)
      }
      if let target {
        await self.player.seek(to: target, toleranceBefore: .zero, toleranceAfter: .zero)
      }
      if self.wantsPlay { self.startPlayback() }
    }
  }

  private func itemChanged(_ item: AVPlayerItem) {
    if item.status == .readyToPlay { status.isHidden = true }
    if item.status == .failed {
      status.text = options.urls.isEmpty
        ? "Bu video açılamadı" : "Film açılamadı, bağlantını kontrol et"
      status.isHidden = false
    }
  }

  private func startPlayback() {
    wantsPlay = true
    player.playImmediately(atRate: speed)
    playButton.setTitle("❚❚", for: .normal)
  }

  private func observe() {
    let interval = CMTime(seconds: 0.5, preferredTimescale: 600)
    timeObserver = player.addPeriodicTimeObserver(forInterval: interval, queue: .main) {
      [weak self] _ in
      MainActor.assumeIsolated { self?.updatePosition() }
    }
    controlObservation = player.observe(\.timeControlStatus) { [weak self] player, _ in
      DispatchQueue.main.async {
        guard let self, player.currentItem?.status == .readyToPlay else { return }
        self.status.isHidden = player.timeControlStatus != .waitingToPlayAtSpecifiedRate
        if player.timeControlStatus == .paused { self.playButton.setTitle("▶", for: .normal) }
      }
    }
  }

  private var durationSeconds: Double {
    let value = player.currentItem?.duration.seconds ?? 0
    return value.isFinite ? value : 0
  }

  private func updatePosition() {
    let total = durationSeconds
    guard total > 0 else { return }
    let now = player.currentTime().seconds
    if !scrubbing { slider.value = Float(now / total) }
    timeLabel.text = "\(clock(now)) / \(clock(total))"
  }

  private func clock(_ seconds: Double) -> String {
    let s = Int(seconds.isFinite ? seconds : 0)
    return s >= 3600
      ? String(format: "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60)
      : String(format: "%d:%02d", s / 60, s % 60)
  }

  @objc private func enteredBackground() {
    wantsPlay = false
    player.pause()
    saveProgress()
  }

  private func saveProgress() {
    let total = durationSeconds
    guard total > 0 else { return }
    let value: [String: Any] = [
      "key": options.key ?? options.uri,
      "name": options.title ?? "Video",
      "permille": Int(player.currentTime().seconds * 1000 / total),
    ]
    if let data = try? JSONSerialization.data(withJSONObject: value),
      let text = String(data: data, encoding: .utf8) {
      UserDefaults.standard.set(text, forKey: Self.pendingKey)
    }
  }

  // MARK: - Görünüm

  private func pill(_ title: String, selected: Bool = false) -> UIButton {
    let button = UIButton(type: .custom)
    button.setTitle(title, for: .normal)
    button.titleLabel?.font = .boldSystemFont(ofSize: 14)
    button.contentEdgeInsets = UIEdgeInsets(top: 10, left: 12, bottom: 10, right: 12)
    button.layer.cornerRadius = 19
    select(button, selected)
    return button
  }

  private func select(_ button: UIButton, _ selected: Bool) {
    button.backgroundColor = selected ? accent : card2
    button.setTitleColor(selected ? onAccent : ink, for: .normal)
  }

  private func label(_ text: String, size: CGFloat) -> UILabel {
    let view = UILabel()
    view.text = text
    view.textColor = ink
    view.font = .systemFont(ofSize: size)
    view.numberOfLines = 0
    return view
  }

  private func buildViews() {
    videoView.playerLayer.player = player
    videoView.playerLayer.videoGravity = .resizeAspect
    videoView.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(videoView)
    videoView.addGestureRecognizer(
      UITapGestureRecognizer(target: self, action: #selector(toggleControls)))

    slider.minimumTrackTintColor = accent
    slider.thumbTintColor = accent
    slider.addTarget(self, action: #selector(scrubStarted), for: .touchDown)
    slider.addTarget(self, action: #selector(scrubbed), for: .valueChanged)
    slider.addTarget(
      self, action: #selector(scrubEnded), for: [.touchUpInside, .touchUpOutside, .touchCancel])

    timeLabel.textColor = ink
    timeLabel.font = .monospacedDigitSystemFont(ofSize: 12, weight: .regular)
    timeLabel.adjustsFontSizeToFitWidth = true
    timeLabel.setContentHuggingPriority(.defaultLow, for: .horizontal)
    timeLabel.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)

    playButton.addTarget(self, action: #selector(togglePlay), for: .touchUpInside)
    speedButton.addTarget(self, action: #selector(chooseSpeed), for: .touchUpInside)
    let imageButton = pill("Görüntü")
    imageButton.addTarget(self, action: #selector(togglePanel), for: .touchUpInside)

    var buttons: [UIView] = [playButton, timeLabel, speedButton]
    if !options.urls.isEmpty, options.labels.indices.contains(quality) {
      qualityButton.setTitle(options.labels[quality], for: .normal)
      qualityButton.addTarget(self, action: #selector(chooseQuality), for: .touchUpInside)
      buttons.append(qualityButton)
    }
    buttons.append(imageButton)
    let row = UIStackView(arrangedSubviews: buttons)
    row.spacing = 6
    row.alignment = .center

    controls.axis = .vertical
    controls.spacing = 8
    controls.addArrangedSubview(slider)
    controls.addArrangedSubview(row)
    controls.isLayoutMarginsRelativeArrangement = true
    controls.layoutMargins = UIEdgeInsets(top: 12, left: 14, bottom: 12, right: 14)
    controls.backgroundColor = UIColor.black.withAlphaComponent(0.6)
    controls.layer.cornerRadius = 16
    controls.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(controls)

    buildPanel()

    status.textColor = ink
    status.textAlignment = .center
    status.numberOfLines = 0
    status.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(status)

    // iPhone'da geri tuşu olmadığı için kapatma düğmesi.
    let close = pill("✕")
    close.addTarget(self, action: #selector(closeTapped), for: .touchUpInside)
    close.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(close)

    let safe = view.safeAreaLayoutGuide
    let panelWidth = panel.widthAnchor.constraint(equalToConstant: 340)
    panelWidth.priority = .defaultHigh
    NSLayoutConstraint.activate([
      videoView.topAnchor.constraint(equalTo: view.topAnchor),
      videoView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
      videoView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      videoView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
      controls.leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 8),
      controls.trailingAnchor.constraint(equalTo: safe.trailingAnchor, constant: -8),
      controls.bottomAnchor.constraint(equalTo: safe.bottomAnchor, constant: -4),
      panelWidth,
      panel.leadingAnchor.constraint(greaterThanOrEqualTo: safe.leadingAnchor, constant: 8),
      panel.trailingAnchor.constraint(equalTo: safe.trailingAnchor, constant: -8),
      panel.bottomAnchor.constraint(equalTo: controls.topAnchor, constant: -8),
      status.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      status.centerYAnchor.constraint(equalTo: view.centerYAnchor),
      status.widthAnchor.constraint(lessThanOrEqualTo: view.widthAnchor, constant: -48),
      close.topAnchor.constraint(equalTo: safe.topAnchor, constant: 8),
      close.leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 12),
    ])
    refreshPanel()
  }

  private func buildPanel() {
    panel.axis = .vertical
    panel.spacing = 4
    panel.isLayoutMarginsRelativeArrangement = true
    panel.layoutMargins = UIEdgeInsets(top: 12, left: 14, bottom: 12, right: 14)
    panel.backgroundColor = card
    panel.layer.cornerRadius = 20
    panel.isHidden = true
    panel.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(panel)

    hdrNote.text = "HDR video: bozulmasın diye olduğu gibi HDR oynatılıyor."
    hdrNote.textColor = ink
    hdrNote.font = .systemFont(ofSize: 14)
    hdrNote.numberOfLines = 0
    hdrNote.isHidden = true
    panel.addArrangedSubview(hdrNote)

    adjustments.axis = .vertical
    adjustments.spacing = 2
    panel.addArrangedSubview(adjustments)

    let presetRow = UIStackView()
    presetRow.spacing = 6
    presetRow.distribution = .fillEqually
    for (index, name) in Self.presetNames.enumerated() {
      let button = pill(name)
      button.tag = index
      button.addTarget(self, action: #selector(choosePreset(_:)), for: .touchUpInside)
      presetButtons.append(button)
      presetRow.addArrangedSubview(button)
    }
    adjustments.addArrangedSubview(presetRow)

    for index in 0..<3 {
      let caption = label("", size: 13)
      let bar = UISlider()
      bar.tag = index
      bar.minimumValue = Self.minimums[index]
      bar.maximumValue = Self.maximums[index]
      bar.minimumTrackTintColor = accent
      bar.thumbTintColor = accent
      bar.addTarget(self, action: #selector(imageChanged(_:)), for: .valueChanged)
      bar.addTarget(
        self, action: #selector(saveImage), for: [.touchUpInside, .touchUpOutside, .touchCancel])
      imageLabels.append(caption)
      imageSliders.append(bar)
      adjustments.addArrangedSubview(caption)
      adjustments.addArrangedSubview(bar)
    }

    let compare = pill("Basılı tut: orijinali gör")
    compare.addTarget(self, action: #selector(compareStarted), for: .touchDown)
    compare.addTarget(
      self, action: #selector(compareEnded), for: [.touchUpInside, .touchUpOutside, .touchCancel])
    adjustments.addArrangedSubview(compare)
  }

  private func updatePanelMode() {
    hdrNote.isHidden = !isHDR
    adjustments.isHidden = isHDR
  }

  private func refreshPanel() {
    let values = settings.values
    for index in 0..<3 {
      imageSliders[index].value = Float(values[index])
      imageLabels[index].text = "\(Self.sliderNames[index])  %\(values[index])"
      select(presetButtons[index], values == Self.presets[index])
    }
  }

  /// Duraklatılmışken ekrandaki kare de yeni ayarla çizilsin.
  private func redraw() {
    guard player.timeControlStatus == .paused, let item = player.currentItem else { return }
    item.videoComposition = composition?.mutableCopy() as? AVVideoComposition
  }

  // MARK: - Olaylar

  @objc private func closeTapped() { dismiss(animated: true) }

  @objc private func toggleControls() {
    controls.isHidden.toggle()
    if controls.isHidden { panel.isHidden = true }
  }

  @objc private func togglePanel() { panel.isHidden.toggle() }

  @objc private func togglePlay() {
    if player.timeControlStatus == .paused {
      if durationSeconds > 0, player.currentTime().seconds >= durationSeconds - 0.5 {
        player.seek(to: .zero)
      }
      startPlayback()
    } else {
      wantsPlay = false
      player.pause()
      playButton.setTitle("▶", for: .normal)
    }
  }

  @objc private func scrubStarted() { scrubbing = true }
  @objc private func scrubEnded() { scrubbing = false }

  @objc private func scrubbed() {
    let total = durationSeconds
    guard total > 0 else { return }
    player.seek(
      to: CMTime(seconds: total * Double(slider.value), preferredTimescale: 600),
      toleranceBefore: .zero, toleranceAfter: .zero)
  }

  @objc private func choosePreset(_ sender: UIButton) {
    settings.values = Self.presets[sender.tag]
    refreshPanel()
    saveImage()
    redraw()
  }

  @objc private func imageChanged(_ sender: UISlider) {
    var values = settings.values
    values[sender.tag] = Int(sender.value.rounded())
    settings.values = values
    refreshPanel()
    redraw()
  }

  @objc private func saveImage() {
    UserDefaults.standard.set(settings.values, forKey: Self.imageKey)
  }

  @objc private func compareStarted() {
    settings.comparing = true
    redraw()
  }

  @objc private func compareEnded() {
    settings.comparing = false
    redraw()
  }

  private func choose(_ title: String, _ names: [String], from source: UIView, _ picked: @escaping (Int) -> Void) {
    let sheet = UIAlertController(title: title, message: nil, preferredStyle: .actionSheet)
    for (index, name) in names.enumerated() {
      sheet.addAction(UIAlertAction(title: name, style: .default) { _ in picked(index) })
    }
    sheet.addAction(UIAlertAction(title: "Vazgeç", style: .cancel))
    sheet.popoverPresentationController?.sourceView = source
    sheet.popoverPresentationController?.sourceRect = source.bounds
    present(sheet, animated: true)
  }

  private func speedName(_ value: Float) -> String {
    value == value.rounded() ? "\(Int(value))x" : "\(value)x"
  }

  @objc private func chooseSpeed() {
    choose("Oynatma hızı", Self.speeds.map(speedName), from: speedButton) { [weak self] index in
      guard let self else { return }
      self.speed = Self.speeds[index]
      self.speedButton.setTitle(self.speedName(self.speed), for: .normal)
      if self.player.timeControlStatus != .paused { self.startPlayback() }
    }
  }

  @objc private func chooseQuality() {
    choose("Kalite", options.labels, from: qualityButton) { [weak self] index in
      guard let self, index != self.quality, let next = URL(string: self.options.urls[index]) else {
        return
      }
      let time = self.player.currentTime()
      self.wantsPlay = self.player.timeControlStatus != .paused
      self.quality = index
      self.url = next
      self.qualityButton.setTitle(self.options.labels[index], for: .normal)
      self.player.pause()
      self.load(next, at: time, permille: 0)
    }
  }
}
