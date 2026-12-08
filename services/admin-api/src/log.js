import { createHash, randomBytes } from 'node:crypto';

// Log de segurança em JSON (stdout). NUNCA registra senhas, códigos MFA, tokens, cookies ou e-mails:
// e-mail e IP entram apenas como hash curto com sal por processo (correlação sem identificação direta).
const SALT = randomBytes(16);

export function shortHash(value) {
  return createHash('sha256').update(SALT).update(String(value ?? '')).digest('hex').slice(0, 12);
}

export function createLogger(write = (line) => console.log(line), now = () => new Date()) {
  return function log(event, fields = {}) {
    write(JSON.stringify({ t: now().toISOString(), event, ...fields }));
  };
}
