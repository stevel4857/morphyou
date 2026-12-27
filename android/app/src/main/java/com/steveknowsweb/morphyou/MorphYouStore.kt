package com.steveknowsweb.morphyou

import org.json.JSONArray
import org.json.JSONObject
import java.io.File

class MorphYouStore(private val file: File) {
    private val lock = Any()
    private var data: JSONObject = read()

    fun get(keysJson: String?): String = synchronized(lock) {
        val keys = parseKeys(keysJson)
        if (keys == null) return data.toString()
        val out = JSONObject()
        keys.forEach { key ->
            if (data.has(key)) out.put(key, data.get(key))
        }
        if (keys.size == 1 && keysJson != null && !keysJson.trim().startsWith("[") && !keysJson.trim().startsWith("{") && keysJson.trim() != "null") {
            return out.toString()
        }
        out.toString()
    }

    fun set(itemsJson: String) = synchronized(lock) {
        val items = JSONObject(itemsJson)
        val names = items.keys()
        while (names.hasNext()) {
            val key = names.next()
            data.put(key, items.get(key))
        }
        persist()
    }

    private fun parseKeys(keysJson: String?): List<String>? {
        if (keysJson.isNullOrBlank() || keysJson == "null") return null
        val trimmed = keysJson.trim()
        return when {
            trimmed.startsWith("[") -> {
                val array = JSONArray(trimmed)
                (0 until array.length()).map { array.getString(it) }
            }
            trimmed.startsWith("{") -> {
                val obj = JSONObject(trimmed)
                obj.keys().asSequence().toList()
            }
            else -> listOf(trimmed.trim('"'))
        }
    }

    private fun read(): JSONObject {
        return try {
            if (!file.exists()) JSONObject() else JSONObject(file.readText())
        } catch (_: Exception) {
            JSONObject()
        }
    }

    private fun persist() {
        file.parentFile?.mkdirs()
        file.writeText(data.toString())
    }
}
