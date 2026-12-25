// Lee .env si existe. Lo que ya venga en el entorno manda.
try { process.loadEnvFile?.(); } catch { /* sin .env */ }
