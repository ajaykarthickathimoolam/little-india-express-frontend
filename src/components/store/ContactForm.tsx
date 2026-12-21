"use client";

import { FormEvent, useState } from "react";

export function ContactForm() {
  const [notice, setNotice] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("This form does not send a message yet. Please use the store contact details on this page, or track an existing order from your account.");
  }

  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-6">
      <h2 className="font-headline text-headline-sm text-navy">Send us a Message</h2>
      <label className="flex flex-col gap-1">
        <span className="font-label text-label-md">Name</span>
        <input name="name" required className="field" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-label text-label-md">Email</span>
        <input name="email" type="email" required className="field" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-label text-label-md">Message</span>
        <textarea name="message" required rows={5} className="field" />
      </label>
      <button type="submit" className="btn-primary w-fit">
        Send Message
      </button>
      {notice && (
        <p className="font-body text-body-md text-muted" role="status">
          {notice}
        </p>
      )}
    </form>
  );
}
