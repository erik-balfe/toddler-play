package app.toddlerplay

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** One-time, parent-facing setup screen shown before play. Plain Views, no libraries. */
class SetupScreen(
    private val ctx: Context,
    private val onOpenSettings: () -> Unit,
    private val onCheck: () -> Unit,
    private val onStart: () -> Unit,
    private val onDontShow: () -> Unit,
) {
    private fun dp(v: Int) = (v * ctx.resources.displayMetrics.density).toInt()
    private fun text(s: CharSequence, size: Float, bold: Boolean = false, color: Int = Color.WHITE) = TextView(ctx).apply {
        text = s; textSize = size; setTextColor(color); if (bold) typeface = Typeface.DEFAULT_BOLD
        setPadding(0, dp(6), 0, dp(6)); setTextIsSelectable(false)
    }
    private fun button(label: Int, color: Int, click: () -> Unit) = Button(ctx).apply {
        setText(label); isAllCaps = false; setTextColor(Color.WHITE); setBackgroundColor(color); textSize = 17f
        setOnClickListener { click() }
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(52)).apply { topMargin = dp(10) }
    }

    fun build(pinning: Boolean, owner: Boolean): View {
        val col = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(24), dp(40), dp(24), dp(40)) }
        col.addView(text(ctx.getString(R.string.setup_title), 24f, true))
        col.addView(text(ctx.getString(R.string.setup_intro), 16f))
        col.addView(text(ctx.getString(R.string.status_title), 18f, true))
        val on = Color.parseColor("#7CE08A"); val off = Color.parseColor("#FFB4A8")
        col.addView(text(ctx.getString(R.string.status_pinning, ctx.getString(if (pinning) R.string.state_on else R.string.state_off)), 17f, color = if (pinning) on else off).also { it.tag = "status_pinning" })
        col.addView(text(ctx.getString(R.string.status_owner, ctx.getString(if (owner) R.string.state_owner_on else R.string.state_owner_off)), 17f, color = if (owner) on else off).also { it.tag = "status_owner" })
        col.addView(text(ctx.getString(R.string.level1_title), 18f, true))
        col.addView(text(ctx.getString(R.string.level1_steps), 15f, color = Color.parseColor("#D8D8E8")))
        col.addView(button(R.string.btn_open_settings, Color.parseColor("#3B5BA8")) { onOpenSettings() })
        col.addView(button(R.string.btn_check, Color.parseColor("#44446A")) { onCheck() })
        col.addView(text(ctx.getString(R.string.level2_title), 18f, true).apply { setPadding(0, dp(22), 0, dp(6)) })
        col.addView(text(ctx.getString(R.string.level2_steps), 15f, color = Color.parseColor("#D8D8E8")).apply { setTextIsSelectable(true) })
        col.addView(button(if (pinning || owner) R.string.btn_start else R.string.btn_start_anyway, Color.parseColor("#2E9C5A")) { onStart() })
        if (!pinning && !owner) col.addView(button(R.string.btn_dont_show, Color.parseColor("#38385A")) { onDontShow() })
        col.gravity = Gravity.START
        return ScrollView(ctx).apply { setBackgroundColor(Color.parseColor("#23233A")); isFillViewport = true; addView(col) }
    }
}
