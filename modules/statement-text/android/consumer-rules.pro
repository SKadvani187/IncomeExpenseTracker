# pdfbox-android references an optional JPEG2000 decoder (com.gemalto.jp2:jp2-android)
# that is not bundled. Without this, R8 fails the release build with "Missing class".
-dontwarn com.gemalto.jp2.**
