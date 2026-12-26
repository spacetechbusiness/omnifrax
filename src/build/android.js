// A starting point for Google's display glasses, whose apps are Android apps drawn with Jetpack Compose Glimmer.
// IMPORTANT: this Kotlin was written from Google's public guides in December 2026. It has never been compiled or run on glasses.
import { mustBeApproved } from '../core/approve.js';

const k = (s) => JSON.stringify(String(s)).replaceAll('$', '\\$');

/** { path: text } for a folder called android. server is the https address where the app's backend runs. */
export async function androidStarter(doc, { server = 'https://your-app.example', packageName = `omnifrax.${doc.app.name}` } = {}) {
  await mustBeApproved(doc);
  const cards = doc.screens.filter((s) => !s.for || s.for.includes('anyone')).flatMap((s) => s.show.flatMap((b) => {
    if (b.kind === 'list' && doc.data[b.data].can?.see?.includes('anyone')) { const f = doc.data[b.data].fields; return [`Card.Records(${k(b.title || doc.data[b.data].title || b.data)}, ${k(b.data)}, listOf(${b.shows.filter((x) => !f[x].only || f[x].only.includes('anyone')).slice(0, 4).map((x) => `${k(x)} to ${k(f[x].label || x)}`).join(', ')}))`]; }
    if (b.kind === 'heading' || b.kind === 'text') return [`Card.Words(${k(s.title)}, ${k(b.text.slice(0, 300))})`];
    if (b.kind === 'bullets') return [`Card.Words(${k(s.title)}, ${k(b.items.slice(0, 5).join('\n'))})`];
    return [];
  }));
  if (!cards.length) cards.push(`Card.Words(${k(doc.app.title)}, "Open this app on your phone to add records.")`);
  return {
    'android/README.md': `# ${doc.app.title} for Google's display glasses

This is a starting point, not a finished app. It was written from Google's public guides in December 2026. It has never been compiled or run on glasses, so expect to fix small things.

Google's display glasses run Android apps, not web pages. At the time of writing the display parts are a developer preview, tested in Android Studio's emulator. Check Google's pages before you start:

- https://developer.android.com/develop/xr/jetpack-xr-sdk/glasses/first-activity
- https://developer.android.com/jetpack/androidx/releases/xr-glimmer

## Steps

1. In Android Studio (a version with the glasses emulator), make a new project with the package name \`${packageName}\`.
2. Copy \`GlassesActivity.kt\` into its source folder.
3. Copy the lines in \`manifest-part.xml\` into \`AndroidManifest.xml\`.
4. Add the lines in \`build-part.gradle.kts\` to the app's build file. Look up the newest versions first.
5. Put your server's https address in \`SERVER\` at the top of \`GlassesActivity.kt\`.
6. Run it in the glasses emulator.

It shows what anyone may see: text and public lists. Forms and sign-in stay on the phone or the web page for now.
`,
    'android/GlassesActivity.kt': `// Written by Omnifrax from the approved JSON of ${doc.app.title.replace(/[\r\n]/g, ' ')}. Never compiled: see README.md.
package ${packageName}

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.xr.glimmer.ActionCard
import androidx.xr.glimmer.Button
import androidx.xr.glimmer.GlimmerTheme
import androidx.xr.glimmer.Text
import androidx.xr.glimmer.surface
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

private const val SERVER = ${k(server)}

sealed interface Card {
    data class Words(val title: String, val text: String) : Card
    data class Records(val title: String, val data: String, val shows: List<Pair<String, String>>) : Card
}

private val CARDS: List<Card> = listOf(
    ${cards.join(',\n    ')},
)

class GlassesActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { GlimmerTheme { Cards() } }
    }
}

@Composable
private fun Cards() {
    var at by remember { mutableIntStateOf(0) }
    val card = CARDS[at % CARDS.size]
    val title = when (card) { is Card.Words -> card.title; is Card.Records -> card.title }
    var text by remember(at) { mutableStateOf("Loading") }
    LaunchedEffect(at) { text = when (card) { is Card.Words -> card.text; is Card.Records -> load(card) } }
    // Black is see-through on these displays.
    Box(modifier = Modifier.surface(focusable = false).fillMaxSize(), contentAlignment = Alignment.Center) {
        ActionCard(title = { Text(title) }, action = { Button(onClick = { at += 1 }) { Text("Next") } }) { Text(text) }
    }
}

private suspend fun load(card: Card.Records): String = withContext(Dispatchers.IO) {
    try {
        val c = URL("$SERVER/api/data/\${card.data}").openConnection() as HttpURLConnection
        val rows = c.inputStream.bufferedReader().use { JSONObject(it.readText()) }.getJSONArray("records")
        if (rows.length() == 0) return@withContext "Nothing here yet."
        val last = rows.getJSONObject(rows.length() - 1)
        card.shows.filter { last.has(it.first) }.joinToString("\\n") { "\${it.second}: \${last.get(it.first)}" }
    } catch (e: Exception) { "The server can't be reached." }
}
`,
    'android/manifest-part.xml': `<!-- Inside <manifest>: -->
<uses-permission android:name="android.permission.INTERNET" />
<!-- Inside <application>: -->
<activity android:name=".GlassesActivity" android:exported="true"
    android:requiredDisplayCategory="android.hardware.display.category.XR_PROJECTED">
    <intent-filter>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.XR_PROJECTED_LAUNCHER" />
    </intent-filter>
</activity>
`,
    'android/build-part.gradle.kts': `// Versions as read in December 2026. They are previews and change often.
dependencies {
    implementation("androidx.xr.runtime:runtime:1.1.0-alpha04")
    implementation("androidx.xr.projected:projected:1.0.0-alpha14")
    implementation("androidx.xr.glimmer:glimmer:1.0.0-alpha24")
}
`,
  };
}
