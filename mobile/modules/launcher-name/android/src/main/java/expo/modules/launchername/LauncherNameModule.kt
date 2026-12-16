package expo.modules.launchername

import android.content.ComponentName
import android.content.pm.PackageManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Escolhe qual atalho aparece na lista de apps: "Calculadora" ou "Ponto Helô" (issue #139).
 * Os dois são activity-alias criados por plugins/withNeutralLauncher.js.
 */
class LauncherNameModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LauncherName")

    AsyncFunction("setBrand") { brand: Boolean ->
      // Liga um antes de desligar o outro: o app nunca fica sem atalho.
      setEnabled(if (brand) BRAND else NEUTRAL, true)
      setEnabled(if (brand) NEUTRAL else BRAND, false)
    }
  }

  private fun setEnabled(alias: String, enabled: Boolean) {
    val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
    val component = ComponentName(context.packageName, "${context.packageName}.$alias")
    val wanted = if (enabled) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
    val packages = context.packageManager
    if (packages.getComponentEnabledSetting(component) == wanted) return
    packages.setComponentEnabledSetting(component, wanted, PackageManager.DONT_KILL_APP)
  }

  private companion object {
    const val NEUTRAL = "LauncherNeutral"
    const val BRAND = "LauncherBrand"
  }
}
