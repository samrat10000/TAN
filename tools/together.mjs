// Runs the game with live rooms on this computer. The dev tool's request recorder jams on movement messages, so it is off.
import {spawn} from 'node:child_process'
spawn('npx wrangler@4 dev --port 5181', {shell: true, stdio: 'inherit', env: {...process.env, X_LOCAL_OBSERVABILITY: 'false'}}).on('exit', code => process.exit(code ?? 0))
