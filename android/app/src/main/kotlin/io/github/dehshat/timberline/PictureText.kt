package io.github.dehshat.timberline

import android.content.Context
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

/** Reads the words in one picture the person picked. The model ships inside the app and the picture is never copied. */
object PictureText {
    fun read(context: Context, uri: Uri, done: (String) -> Unit) {
        try {
            val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            reader.process(InputImage.fromFilePath(context, uri))
                .addOnSuccessListener { done(it.text.take(4000)) }
                .addOnFailureListener { done("") }
                .addOnCompleteListener { reader.close() }
        } catch (e: Exception) {
            done("")
        }
    }
}
