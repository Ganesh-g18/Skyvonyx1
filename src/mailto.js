export const EMAIL = 'skyvonyx@gmail.com'

export function mailto({ name, email, company, message }) {
  const subject = `New message from ${name}${company ? ` - ${company}` : ''}`
  const body = `Name: ${name}\nEmail: ${email}\nCompany: ${company}\n\nMessage:\n${message}`
  return `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
