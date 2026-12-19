/** Small helper for CLI scripts: read a required environment variable or exit with a clear message. */
export function need(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing ${name}. Copy backend/.env.example to backend/.env and fill it in.`);
    process.exit(1);
  }
  return v;
}

export const log = (m: string) => console.log(`• ${m}`);
