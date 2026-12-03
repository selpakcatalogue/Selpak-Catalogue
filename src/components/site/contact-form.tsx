"use client";

import { useActionState } from "react";
import { sendMessage } from "@/lib/actions/contact";
import { keepValuesSubmit } from "@/lib/use-action-keep";
import { CONTACT_TOPICS, type FormState } from "@/lib/validation";

const field = "h-11 w-full rounded-md border-[1.5px] border-input bg-card px-3.5 text-[15px] placeholder:text-muted-foreground aria-invalid:border-destructive";
const label = "mb-1.5 block text-[13px] font-semibold text-ink";
const initial: FormState = { ok: false };

export function ContactForm() {
  const [state, action, pending] = useActionState(sendMessage, initial);

  if (state.ok) {
    return (
      <div role="status" className="panel p-6">
        <h2 className="text-xl font-bold text-success">Message sent</h2>
        <p className="mt-2">{state.message}</p>
      </div>
    );
  }

  const error = (name: string) =>
    state.errors?.[name] ? (
      <p id={`contact-${name}-error`} className="mt-1 text-sm text-destructive">
        {state.errors[name]}
      </p>
    ) : null;
  const invalid = (name: string) => ({
    "aria-invalid": state.errors?.[name] ? true : undefined,
    "aria-describedby": state.errors?.[name] ? `contact-${name}-error` : undefined,
  });

  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} noValidate className="panel grid gap-3.5 p-5">
      <h2 className="text-xl font-bold">Send us a message</h2>
      {/* Not for people: left empty by humans, filled by form-spamming scripts. */}
      <div className="hidden" aria-hidden>
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <label htmlFor="contact-name" className={label}>
          Name
        </label>
        <input id="contact-name" name="name" type="text" autoComplete="name" placeholder="Your name" required className={field} {...invalid("name")} />
        {error("name")}
      </div>
      <div>
        <label htmlFor="contact-phone" className={label}>
          Mobile number
        </label>
        <input id="contact-phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10-digit mobile number" required className={field} {...invalid("phone")} />
        {error("phone")}
      </div>
      <div>
        <label htmlFor="contact-topic" className={label}>
          Topic
        </label>
        <select id="contact-topic" name="topic" defaultValue={CONTACT_TOPICS[0]} className={field} {...invalid("topic")}>
          {CONTACT_TOPICS.map((topic) => (
            <option key={topic} value={topic}>
              {topic}
            </option>
          ))}
        </select>
        {error("topic")}
      </div>
      <div>
        <label htmlFor="contact-message" className={label}>
          Message
        </label>
        <textarea id="contact-message" name="message" rows={4} maxLength={2000} placeholder="How can we help?" required className={`${field} h-auto min-h-24 py-2.5`} {...invalid("message")} />
        {error("message")}
      </div>
      {state.message && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending} className="h-11 rounded-full bg-primary px-5 text-[15px] font-semibold text-primary-foreground hover:bg-blue-700 disabled:opacity-60">
        {pending ? "Sending" : "Send message"}
      </button>
    </form>
  );
}
