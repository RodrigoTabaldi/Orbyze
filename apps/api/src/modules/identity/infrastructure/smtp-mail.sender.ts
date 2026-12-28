import nodemailer, { type Transporter } from 'nodemailer';
import type { MailSender, OutgoingMailMessage } from '../application/identity-repository.port.js';

export interface SmtpMailConfig {
  readonly host: string;
  readonly port: number;
  readonly from: string;
  readonly user?: string;
  readonly password?: string;
  readonly secure: boolean;
  readonly requireTLS: boolean;
}

export class SmtpMailSender implements MailSender {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: SmtpMailConfig) {
    this.from = config.from;
    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      requireTLS: config.requireTLS && !config.secure,
      auth:
        config.user && config.password ? { user: config.user, pass: config.password } : undefined,
    });
  }

  async send(message: OutgoingMailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }
}

export class InMemoryMailSender implements MailSender {
  readonly sentMessages: OutgoingMailMessage[] = [];

  async send(message: OutgoingMailMessage): Promise<void> {
    this.sentMessages.push(message);
  }

  clear(): void {
    this.sentMessages.length = 0;
  }
}
