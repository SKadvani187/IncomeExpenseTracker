Pod::Spec.new do |s|
  s.name = 'StatementText'
  s.version = '1.0.0'
  s.summary = 'Local PDF text extraction for Daybook'
  s.description = s.summary
  s.license = 'MIT'
  s.author = 'Daybook'
  s.homepage = 'https://developer.apple.com/documentation/pdfkit'
  s.source = { :path => '.' }
  s.platform = :ios, '16.4'
  s.static_framework = true
  s.swift_version = '5.0'
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'PDFKit'
  s.source_files = '**/*.swift'
end
