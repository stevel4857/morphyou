package com.steveknowsweb.morphyou

import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class MorphYouStoreTest {
    @Test
    fun persistsLibraryJson() {
        val file = File.createTempFile("morphyou-store", ".json")
        file.deleteOnExit()
        val store = MorphYouStore(file)
        store.set("""{"morphyouLibrary":{"videos":[{"id":"dQw4w9WgXcQ"}]}}""")
        val again = MorphYouStore(file)
        assertTrue(again.get("morphyouLibrary").contains("dQw4w9WgXcQ"))
    }
}
