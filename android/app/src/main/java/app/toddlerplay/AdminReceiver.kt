package app.toddlerplay

import android.app.admin.DeviceAdminReceiver

/** Only needed for the optional device-owner (full kiosk) mode. Does nothing by itself. */
class AdminReceiver : DeviceAdminReceiver()
