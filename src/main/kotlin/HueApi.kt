package lahtinen.apps

import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody

// https://www.burgestrand.se/hue-api/
// http://192.168.68.51/debug/clip.html
// https://www.home-assistant.io/installation/
// https://github.com/tigoe/hue-control?tab=readme-ov-file
// https://github.com/peter-murray/node-hue-api/blob/typescript/docs/light.md
class HueApi(config: Config) {

    private val baseUrl = "${config.hueIp}/api/${config.username}"
    private val client = OkHttpClient()
    private val mapper = Gson()

    fun getLights(): Map<String, Light> {
        val type = object : TypeToken<Map<String, Light>>() {}.type
        return client.newCall(
            Request.Builder()
                .url("$baseUrl/lights")
                .get()
                .build()
        ).execute().use {
            mapper.fromJson(it.body?.string(), type)
        }
    }

    fun toggle(id: String, on: Boolean, color: Color? = null) {
        val body = if(color != null) {
            """{"on":$on, "sat": ${color.saturation}, "bri": ${color.brightness}, "hue": ${color.hue}}"""
        } else {
            """{"on":$on"""
        }

        return client.newCall(
            Request.Builder()
                .url("$baseUrl/lights/$id/state")
                .put(body.toRequestBody())
                .build()
        ).execute().use {
            require(it.isSuccessful) { "Failed to toggle light" }
        }
    }

    fun getScenes(): Map<String, Scene> {
        val type = object : TypeToken<Map<String, Scene>>() {}.type
        return client.newCall(
            Request.Builder()
                .url("$baseUrl/scenes")
                .get()
                .build()
        ).execute().use {
            mapper.fromJson(it.body?.string(), type)
        }
    }
}

data class Light(
    val productname: String,
    val name: String,
    val state: State,
)

data class State(
    val on: Boolean,
)

data class Scene(
    val name: String,
    val group: String,
    val lights: List<String>,
)
