import { useState, type FormEvent } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { PageIntro } from '../components/PageIntro'

export function ContactPage() {
  const [prepared, setPrepared] = useState(false)
  const prepareMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = `Name: ${form.get('name')}\nEmail: ${form.get('email')}\n\n${form.get('message')}`
    window.location.href = `mailto:hello@makerx.studio?subject=${encodeURIComponent(String(form.get('subject') || 'MAKERX enquiry'))}&body=${encodeURIComponent(body)}`
    setPrepared(true)
  }

  return <div className="inner-page section-wrap contact-page">
    <PageIntro eyebrow="GET IN TOUCH" title={<>Let’s start<br /><span>somewhere.</span></>} description="Have a question, an idea, or simply want to say hello? We’d love to hear what you’re thinking." />
    <div className="contact-grid">
      <div className="contact-details">
        <p className="eyebrow"><span className="eyebrow-line" /> CONTACT</p>
        <a className="contact-email" href="mailto:hello@makerx.studio">hello@makerx.studio <ArrowUpRight size={17} /></a>
        <p className="contact-note">For custom ideas, collaborations and general enquiries.</p>
        <div className="contact-extra"><span>STUDIO</span><p>Independent design and 3D-printing studio</p></div>
      </div>
      <form className="maker-form" onSubmit={prepareMessage}>
        <label>Your name<input autoComplete="name" name="name" required /></label>
        <label>Email address<input autoComplete="email" name="email" type="email" required /></label>
        <label>Subject<input name="subject" /></label>
        <label>Message<textarea name="message" rows={5} required /></label>
        <p className="form-note">Your email app will open with your message ready to send.</p>
        <button className="button button-primary" type="submit">{prepared ? 'Open your email app' : 'Prepare message'} <ArrowUpRight size={16} /></button>
      </form>
    </div>
  </div>
}
