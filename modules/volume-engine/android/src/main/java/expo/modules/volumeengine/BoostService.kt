package expo.modules.volumeengine

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service

import android.content.Intent
import android.content.pm.ServiceInfo

import android.os.Build
import android.os.IBinder
import android.util.Log

class BoostService : Service() {

    companion object {

        private const val CHANNEL_ID =
            "volumeplus_boost"

        private const val NOTIFICATION_ID = 1001

        private const val ACTION_STOP =
            "expo.modules.volumeengine.STOP_BOOST"
    }

    private var ownedGeneration = 0L

    override fun onBind(intent: Intent?): IBinder? {
        return null
    }

    private fun createChannel() {

        if (
            Build.VERSION.SDK_INT >=
            Build.VERSION_CODES.O
        ) {

            val channel = NotificationChannel(
                CHANNEL_ID,
                "Processamento de áudio",
                NotificationManager.IMPORTANCE_LOW
            )

            channel.description =
                "Controle de áudio do VolumePlus"

            channel.setShowBadge(false)

            val manager = getSystemService(
                NOTIFICATION_SERVICE
            ) as NotificationManager

            manager.createNotificationChannel(channel)
        }
    }

    private fun createNotification(): Notification {

        val stopIntent = Intent(
            this,
            BoostService::class.java
        ).apply {
            action = ACTION_STOP
        }

        val stopPendingIntent = PendingIntent.getService(
            this,
            1,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or
                PendingIntent.FLAG_IMMUTABLE
        )

        val builder = if (
            Build.VERSION.SDK_INT >=
            Build.VERSION_CODES.O
        ) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            Notification.Builder(this)
        }

        builder
            .setSmallIcon(
                android.R.drawable.ic_lock_silent_mode_off
            )
            .setContentTitle("VolumePlus")
            .setContentText("Processamento de áudio ativo")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .addAction(
                Notification.Action.Builder(
                    android.R.drawable.ic_menu_close_clear_cancel,
                    "Desativar tudo",
                    stopPendingIntent
                ).build()
            )

        packageManager
            .getLaunchIntentForPackage(packageName)
            ?.let { launchIntent ->

                val launchPendingIntent =
                    PendingIntent.getActivity(
                        this,
                        2,
                        launchIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT or
                            PendingIntent.FLAG_IMMUTABLE
                    )

                builder.setContentIntent(
                    launchPendingIntent
                )
            }

        return builder.build()
    }

    override fun onStartCommand(
        intent: Intent?,
        flags: Int,
        startId: Int
    ): Int {

        if (intent?.action == ACTION_STOP) {

            BoostController.stop()

            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()

            return START_NOT_STICKY
        }

        ownedGeneration =
            BoostController.currentGeneration()

        try {

            createChannel()

            val notification = createNotification()

            if (
                Build.VERSION.SDK_INT >=
                Build.VERSION_CODES.UPSIDE_DOWN_CAKE
            ) {

                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                )

            } else {

                startForeground(
                    NOTIFICATION_ID,
                    notification
                )
            }

            if (!BoostController.isActive()) {

                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }

        } catch (error: Exception) {

            Log.e(
                "VolumePlus",
                "Erro no serviço de processamento de áudio",
                error
            )

            BoostController.stopIfGeneration(
                ownedGeneration
            )

            stopSelf()
        }

        return START_NOT_STICKY
    }

    override fun onDestroy() {

        BoostController.stopIfGeneration(
            ownedGeneration
        )

        stopForeground(STOP_FOREGROUND_REMOVE)

        super.onDestroy()
    }
}