import Redis from 'ioredis'

const redis = new Redis('redis://127.0.0.1:6379')
const raw = await redis.get('ihui:ai-world:authoritative:state:v1')
console.log(raw ?? 'null')
await redis.quit()
