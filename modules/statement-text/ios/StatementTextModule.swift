import ExpoModulesCore
import PDFKit

public class StatementTextModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StatementText")
    AsyncFunction("extract") { (uri: String) -> String in
      guard let url = URL(string: uri), let document = PDFDocument(url: url) else {
        throw NSError(domain: "StatementText", code: 1, userInfo: [NSLocalizedDescriptionKey: "Cannot read this PDF. Try a CSV or Excel export."])
      }
      guard !document.isLocked else {
        throw NSError(domain: "StatementText", code: 2, userInfo: [NSLocalizedDescriptionKey: "This PDF is locked. Export an unlocked PDF or a CSV."])
      }
      return (0..<document.pageCount).compactMap { document.page(at: $0)?.string }.joined(separator: "\n")
    }
  }
}
