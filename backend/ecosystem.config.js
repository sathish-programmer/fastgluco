const sharedEnvProduction = {
  NODE_ENV: 'production',
  PORT: 5001,
  MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/fastgluco?retryWrites=true&w=majority'
};

module.exports = {
  apps: [
    {
      // HTTP API only (cron schedules + queue consumers run in mitoreboot-worker)
      name: 'fastgluco-backend',
      script: './dist/server.js',
      instances: 'max', // Utilizes all CPU cores for clustering
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      kill_timeout: 16000, // allow graceful shutdown (server.ts forces exit at 15s)
      env_production: { ...sharedEnvProduction }
    },
    {
      // Background jobs: node-cron schedules + BullMQ workers (libre-sync, email)
      name: 'mitoreboot-worker',
      script: './dist/worker.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      kill_timeout: 31000, // worker waits up to 30s for in-flight jobs
      env_production: { ...sharedEnvProduction }
    }
  ]
};
