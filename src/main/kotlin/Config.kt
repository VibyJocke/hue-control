package lahtinen.apps

import java.io.File


data class Config(
    val hueIp: String,
    val username: String
)

fun getConfig(): Config {
    val config = File("settings.cfg").readLines()
        .associateBy({ it.split("=").first() }, { it.split("=").last() })
        .also { println("Settings: $it") }
    return Config(config[HUE_IP]!!, config[USERNAME]!!)
}