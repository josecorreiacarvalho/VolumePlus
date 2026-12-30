package expo.modules.volumeengine

import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.media.audiofx.AudioEffect
import android.media.audiofx.DynamicsProcessing
import android.os.Build

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.functions.Queues

import kotlin.math.roundToInt

internal object BoostController {

    private var effect: DynamicsProcessing? = null
    private var generation = 0L

    private var boost = 0
    private var boostActive = false
    private var equalizerActive = false

    private val frequencies = floatArrayOf(
        45f,
        90f,
        177f,
        354f,
        707f,
        1414f,
        2828f,
        5657f,
        11314f,
        20000f
    )

    private var bands = List(10) { 0.0 }

    private fun createEffect(): DynamicsProcessing {

        check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            "Processamento de áudio indisponível."
        }

        val config = DynamicsProcessing.Config.Builder(
            DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,
            2,
            false,
            0,
            true,
            3,
            true,
            10,
            true
        ).build()

        val enhancer = DynamicsProcessing(
            0,
            0,
            config
        )

        effect = enhancer
        generation++

        check(enhancer.hasControl()) {
            "Controle de áudio indisponível."
        }

        enhancer.setLimiterAllChannelsTo(
            DynamicsProcessing.Limiter(
                true,
                true,
                0,
                1f,
                60f,
                20f,
                -1f,
                0f
            )
        )

        return enhancer
    }

    private fun applyGain(
        enhancer: DynamicsProcessing
    ) {

        val level = if (boostActive) {
            boost.coerceIn(0, 60) / 60f
        } else {
            0f
        }

        val headroom = if (equalizerActive) {
            (bands.maxOrNull() ?: 0.0)
                .coerceAtLeast(0.0)
                .toFloat()
        } else {
            0f
        }

        enhancer.setInputGainAllChannelsTo(
            level * 6f - headroom
        )

        val compressorFrequencies = floatArrayOf(
            250f,
            3500f,
            20000f
        )

        compressorFrequencies.forEachIndexed {
            index, frequency ->

            enhancer.setMbcBandAllChannelsTo(
                index,
                DynamicsProcessing.MbcBand(
                    true,
                    frequency,
                    10f,
                    100f,
                    1f + level * 0.5f,
                    -12f,
                    3f,
                    -100f,
                    1f,
                    0f,
                    level * 8f
                )
            )
        }
    }

    private fun applyEqualizer(
        enhancer: DynamicsProcessing
    ) {

        val equalizer = DynamicsProcessing.Eq(
            true,
            equalizerActive,
            10
        )

        frequencies.forEachIndexed {
            index, frequency ->

            equalizer.setBand(
                index,
                DynamicsProcessing.EqBand(
                    true,
                    frequency,
                    if (equalizerActive) {
                        bands[index].toFloat()
                    } else {
                        0f
                    }
                )
            )
        }

        enhancer.setPostEqAllChannelsTo(
            equalizer
        )
    }

    private fun reconcile() {

        if (!boostActive && !equalizerActive) {
            stop()
            return
        }

        try {

            val enhancer = effect ?: createEffect()

            check(enhancer.hasControl()) {
                "Controle de áudio indisponível."
            }

            applyGain(enhancer)

            applyEqualizer(enhancer)

            if (!enhancer.getEnabled()) {

                check(
                    enhancer.setEnabled(true) ==
                        AudioEffect.SUCCESS
                ) {
                    "Não foi possível ativar o áudio."
                }
            }

        } catch (error: Exception) {

            stop()
            throw error
        }
    }

    @Synchronized
    fun start(value: Int) {

        boost = value.coerceIn(0, 60)
        boostActive = true

        reconcile()
    }

    @Synchronized
    fun update(value: Int) {

        check(boostActive) {
            "Amplificador desativado."
        }

        boost = value.coerceIn(0, 60)

        reconcile()
    }

    @Synchronized
    fun stopBoost() {

        boost = 0
        boostActive = false

        reconcile()
    }

    @Synchronized
    fun setEqualizer(
        enabled: Boolean,
        values: List<Double>
    ) {

        require(values.size == 10) {
            "O equalizador precisa de 10 bandas."
        }

        require(values.all { it.isFinite() }) {
            "Valores de equalização inválidos."
        }

        bands = values.map {
            it.coerceIn(-10.0, 10.0)
        }

        equalizerActive = enabled

        reconcile()
    }

    @Synchronized
    fun stop() {

        val enhancer = effect

        effect = null
        boost = 0
        boostActive = false
        equalizerActive = false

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

        val running = runCatching {

            enhancer.hasControl() &&
                enhancer.getEnabled()

        }.getOrDefault(false)

        if (!running) {
            stop()
        }

        return running
    }

    @Synchronized
    fun getState(): Map<String, Any> {

        isActive()

        return mapOf(
            "active" to boostActive,
            "boost" to boost,
            "equalizerActive" to equalizerActive,
            "bands" to bands.toList()
        )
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

    private fun serviceIntent(): Intent {

        return Intent(
            context,
            BoostService::class.java
        )
    }

    private fun startService() {

        try {

            val service = if (
                Build.VERSION.SDK_INT >=
                Build.VERSION_CODES.O
            ) {

                context.startForegroundService(
                    serviceIntent()
                )

            } else {

                context.startService(
                    serviceIntent()
                )
            }

            check(service != null) {
                "Serviço de áudio indisponível."
            }

        } catch (error: Exception) {

            BoostController.stop()

            context.stopService(
                serviceIntent()
            )

            throw error
        }
    }

    private fun readState(): Map<String, Any> {

        val state = BoostController.getState()

        if (!BoostController.isActive()) {

            context.stopService(
                serviceIntent()
            )
        }

        return state + mapOf(
            "volume" to readVolume()
        )
    }

    private fun changeAudio(
        operation: () -> Unit
    ): Map<String, Any> {

        val wasActive =
            BoostController.isActive()

        try {

            operation()

            val nowActive =
                BoostController.isActive()

            if (nowActive && !wasActive) {

                startService()

            } else if (!nowActive) {

                context.stopService(
                    serviceIntent()
                )
            }

            return readState()

        } catch (error: Exception) {

            if (!BoostController.isActive()) {

                context.stopService(
                    serviceIntent()
                )
            }

            throw error
        }
    }

    override fun definition() = ModuleDefinition {

        Name("VolumeEngine")

        AsyncFunction("getVolume") {

            readVolume()

        }.runOnQueue(Queues.MAIN)

        AsyncFunction("setVolume") { value: Int ->

            val maximum =
                audioManager.getStreamMaxVolume(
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

            changeAudio {
                BoostController.start(value)
            }

        }.runOnQueue(Queues.MAIN)

        AsyncFunction("setBoost") { value: Int ->

            changeAudio {
                BoostController.update(value)
            }

        }.runOnQueue(Queues.MAIN)

        AsyncFunction("stopBoost") {

            changeAudio {
                BoostController.stopBoost()
            }

        }.runOnQueue(Queues.MAIN)

        AsyncFunction("setEqualizer") {
            enabled: Boolean,
            bands: List<Double> ->

            changeAudio {
                BoostController.setEqualizer(
                    enabled,
                    bands
                )
            }

        }.runOnQueue(Queues.MAIN)

        AsyncFunction("stopAll") {

            changeAudio {
                BoostController.stop()
            }

        }.runOnQueue(Queues.MAIN)
    }
}