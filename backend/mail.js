/** Sends email when SMTP_URL is set. Returns false when nothing was sent, so nobody is told otherwise. */
export async function createMailer(config) {
  if (!config.smtpUrl) return { enabled: false, send: async () => false }
  const { default: nodemailer } = await import('nodemailer')
  const transport = nodemailer.createTransport(config.smtpUrl)
  return {
    enabled: true,
    send: async (to, subject, body) => {
      try {
        await transport.sendMail({ from: config.mailFrom, to, subject, text: body })
        return true
      } catch (error) {
        console.error('Email was not sent:', error.message)
        return false
      }
    },
  }
}
