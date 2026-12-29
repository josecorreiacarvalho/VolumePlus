package expo.modules.volumeengine

import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.media.audiofx.AudioEffect
import android.media.audiofx.LoudnessEnhancer
import android.os.Build

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.functions.Queues

import kotlin.math.roundToInt

internal object BoostController {

    private var effect: LoudnessEnhancer? = null
    private var boost = 0
    private var generation = 0L

    @Synchronized
    fun start(value: Int) {
        stop()

        generation++

        val enhancer = LoudnessEnhancer(0)
        effect = enhancer

        try {
            check(enhancer.hasControl()) {
                "Não foi possível controlar o amplificador."
            }

            val newBoost = value.coerceIn(0, 60)

            enhancer.setTargetGain(newBoost * 10)

            check(
                enhancer.setEnabled(true) == AudioEffect.SUCCESS
            ) {
                "Não foi possível ativar o amplificador."
            }

            boost = newBoost

        } catch (error: Exception) {
            stop()
            throw error
        }
    }

    @Synchronized
    fun update(value: Int) {
        val enhancer = effect
            ?: throw IllegalStateException(
                "Amplificador desativado."
            )

        try {
            check(enhancer.hasControl()) {
                "Controle do áudio indisponível."
            }

            val newBoost = value.coerceIn(0, 60)

            enhancer.setTargetGain(newBoost * 10)

            boost = newBoost

        } catch (error: Exception) {
            stop()
            throw error
        }
    }

    @Synchronized
    fun stop() {
        val enhancer = effect

        effect = null
        boost = 0

        if (enhancer != null) {
            runCatching {
                enhancer.setEnabled(false)
            }

            runCatching {
                enhancer.release()
            }
        }
    }

    @Synchronized
    fun stopIfGeneration(value: Long) {
        if (generation == value) {
            stop()
        }
    }

    @Synchronized
    fun currentGeneration(): Long {
        return generation
    }

    @Synchronized
    fun isActive(): Boolean {
        val enhancer = effect ?: return false

        val active = runCatching {
            enhancer.hasControl() &&
                enhancer.getEnabled()
        }.getOrDefault(false)

        if (!active) {
            stop()
        }

        return active
    }

    @Synchronized
    fun getBoost(): Int {
        return if (isActive()) boost else 0
    }
}

class VolumeEngineModule : Module() {

    private val context: Context
        get() = requireNotNull(
            appContext.reactContext
        ).applicationContext

    private val audioManager: AudioManager
        get() = context.getSystemService(
            Context.AUDIO_SERVICE
        ) as AudioManager

    private fun readVolume(): Int {
        val maximum = audioManager.getStreamMaxVolume(
            AudioManager.STREAM_MUSIC
        )

        val current = audioManager.getStreamVolume(
            AudioManager.STREAM_MUSIC
        )

        if (maximum <= 0) return 0

        return (
            current * 100.0 / maximum
        ).roundToInt().coerceIn(0, 100)
    }

    private fun readState(): Map<String, Any> {
        val active = BoostController.isActive()

        if (!active) {
            context.stopService(
                Intent(context, BoostService::class.java)
            )
        }

        return mapOf(
            "volume" to readVolume(),
            "active" to active,
            "boost" to BoostController.getBoost()
        )
    }

    override fun definition() = ModuleDefinition {

        Name("VolumeEngine")

        AsyncFunction("getVolume") {
            readVolume()
        }.runOnQueue(Queues.MAIN)

        AsyncFunction("setVolume") { value: Int ->

            val maximum = audioManager.getStreamMaxVolume(
                AudioManager.STREAM_MUSIC
            )

            val newVolume = (
                value.coerceIn(0, 100) *
                    maximum / 100.0
            ).roundToInt()

            audioManager.setStreamVolume(
                AudioManager.STREAM_MUSIC,
                newVolume,
                0
            )

            readVolume()

        }.runOnQueue(Queues.MAIN)

        AsyncFunction("getState") {
            readState()
        }.runOnQueue(Queues.MAIN)

        AsyncFunction("startBoost") { value: Int ->

            BoostController.start(value)

            try {
                val intent = Intent(
                    context,
                    BoostService::class.java
                )

                val service = if (
                    Build.VERSION.SDK_INT >=
                    Build.VERSION_CODES.O
                ) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }

                check(service != null) {
                    "Serviço de amplificação indisponível."
                }

            } catch (error: Exception) {
                BoostController.stop()
                throw error
            }

            readState()

        }.runOnQueue(Queues.MAIN)

        AsyncFunction("setBoost") { value: Int ->

            try {
                BoostController.update(value)
            } catch (error: Exception) {
                context.stopService(
                    Intent(context, BoostService::class.java)
                )
                throw error
            }

            readState()

        }.runOnQueue(Queues.MAIN)

        AsyncFunction("stopBoost") {

            BoostController.stop()

            context.stopService(
                Intent(context, BoostService::class.java)
            )

            readState()

        }.runOnQueue(Queues.MAIN)
    }
}