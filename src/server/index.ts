import { Hono } from 'hono'
import { dailyRouter } from './routes/api/daily'
import { blinkRouter, crowdBlinkRouter } from './routes/api/legs/blink'
import { halveRouter } from './routes/api/legs/halve'
import { machineRouter, crowdMachineRouter } from './routes/api/legs/machine'
import { fewerRouter, crowdFewerRouter } from './routes/api/legs/fewer'
import { unanRouter, crowdUnanRouter } from './routes/api/legs/unan'
import { runRouter } from './routes/api/run'
import { statsRouter } from './routes/api/stats'
import { shareRouter } from './routes/api/share'
import { schedulerRouter } from './routes/internal/scheduler'
import { triggersRouter } from './routes/internal/triggers'

const app = new Hono({ strict: false })

app.route('/api/daily', dailyRouter)
app.route('/api/run', runRouter)
app.route('/api/leg/blink', blinkRouter)
app.route('/api/crowd/blink', crowdBlinkRouter)
app.route('/api/leg/halve', halveRouter)
app.route('/api/leg/machine', machineRouter)
app.route('/api/crowd/machine', crowdMachineRouter)
app.route('/api/leg/fewer', fewerRouter)
app.route('/api/crowd/fewer', crowdFewerRouter)
app.route('/api/leg/unan', unanRouter)
app.route('/api/crowd/unan', crowdUnanRouter)
app.route('/api/me/stats', statsRouter)
app.route('/api/share', shareRouter)

app.route('/internal/scheduler', schedulerRouter)
app.route('/internal/triggers', triggersRouter)

export default app
