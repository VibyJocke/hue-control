package lahtinen.apps

const val HUE_IP = "hueIp"
const val USERNAME = "username"

private val config = getConfig()
private val api = HueApi(config)

fun main() {
    val lights = api.getLights()

    println(lights.map { it.key + ": " + it.value.productname })

    val idByName = getIdByName(lights, "Hue color 2") // kontor

    println(idByName)

    api.toggle(idByName, true, Color(254, 254, 15000))
}

private fun getIdByName(lights: Map<String, Light>, name: String): String {
    return lights.filterValues { it.name == name }.keys.first()
}

data class Color(
    val saturation: Int,
    val brightness: Int,
    val hue: Int
)
