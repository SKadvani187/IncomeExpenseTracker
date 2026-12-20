package app.daybook.pdf

import android.net.Uri
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.encryption.InvalidPasswordException
import com.tom_roush.pdfbox.text.PDFTextStripper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class StatementTextModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("StatementText")
    AsyncFunction("extract") { uri: String ->
      val context = requireNotNull(appContext.reactContext)
      PDFBoxResourceLoader.init(context)
      try {
        requireNotNull(context.contentResolver.openInputStream(Uri.parse(uri))).use { stream ->
          PDDocument.load(stream).use { document ->
            require(!document.isEncrypted) { "This PDF is locked. Export an unlocked PDF or a CSV." }
            PDFTextStripper().apply { sortByPosition = true }.getText(document)
          }
        }
      } catch (ex: InvalidPasswordException) {
        throw IllegalArgumentException("This PDF is locked. Export an unlocked PDF or a CSV.", ex)
      }
    }
  }
}
