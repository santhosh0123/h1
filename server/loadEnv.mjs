import dotenv from 'dotenv';

// Real environment variables win over .env.local, which wins over .env
dotenv.config({ path: ['.env.local', '.env'], quiet: true });
