Pod::Spec.new do |s|
  s.name           = 'Mirtv'
  s.version        = '1.0.0'
  s.summary        = 'Mir TV oynatici'
  s.description    = 'Mir TV icin goruntu ayarli video oynatici'
  s.license        = 'UNLICENSED'
  s.author         = 'MiracSoftware'
  s.homepage       = 'https://github.com/MiracSoftware/mir-tv'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/MiracSoftware/mir-tv.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
