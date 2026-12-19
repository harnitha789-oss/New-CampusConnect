import { useState } from 'react'
import { HelpCircle, Mail, MessageSquare, Send, CheckCircle2 } from 'lucide-react'

const FAQS = [
  {
    q: 'How do I register for a program?',
    a: 'Create a student account, browse to Explore Programs, open a program, and click Register now. You will receive a confirmation and it will appear under My Registrations in your dashboard.',
  },
  {
    q: 'What if a program is full?',
    a: 'If a program reaches capacity, registering puts you on the waitlist. You are notified automatically if a spot opens up.',
  },
  {
    q: 'How do I get my certificate?',
    a: 'Certificates are issued after the organiser marks you as completed according to the completion criteria. Your certificates appear under Certificates in your dashboard and include a public verification reference.',
  },
  {
    q: 'Can I cancel a registration?',
    a: 'Yes. Open the program details page and click Cancel registration before the registration deadline.',
  },
  {
    q: 'Who can post a program?',
    a: 'Faculty, organisers, and administrators can create programs. Programs go through an approval workflow before they can be published.',
  },
  {
    q: 'Is my placement information private?',
    a: 'Yes. Placement-related records use strict permissions. Only authorised placement coordinators and administrators can view them.',
  },
]

export const HelpContact = () => {
  const [openFaq, setOpenFaq] = useState(0)
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [sent, setSent] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    setSent(true)
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 mb-4">
          <HelpCircle className="w-6 h-6 text-primary" />
        </div>
        <h1 className="font-display text-2xl md:text-3xl font-bold text-text">Help &amp; contact</h1>
        <p className="mt-2 text-text-secondary">Answers to common questions and a way to reach the CampusConnect team.</p>
      </div>

      <div className="grid lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3">
          <h2 className="font-display text-lg font-semibold text-text mb-4">Frequently asked questions</h2>
          <div className="space-y-3">
            {FAQS.map((faq, i) => (
              <div key={faq.q} className="bg-surface rounded-lg border border-gray-200 overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between gap-3 p-4 text-left focus-ring"
                  aria-expanded={openFaq === i}
                >
                  <span className="font-medium text-sm text-text">{faq.q}</span>
                  <span className="text-primary text-lg leading-none flex-shrink-0">
                    {openFaq === i ? '−' : '+'}
                  </span>
                </button>
                {openFaq === i && (
                  <div className="px-4 pb-4 text-sm text-text-secondary leading-relaxed">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-surface rounded-lg border border-gray-200 p-6">
            <h2 className="font-display text-lg font-semibold text-text mb-4">Send us a message</h2>
            {sent ? (
              <div className="flex items-start gap-2 p-4 rounded-md bg-green-50 border border-green-200 text-sm text-success" role="status">
                <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>Thanks! Your message has been received. We'll get back to you soon.</span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="name" className="label">Name</label>
                  <div className="relative">
                    <MessageSquare className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
                    <input
                      id="name"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="input pl-10"
                      placeholder="Your name"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="help-email" className="label">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
                    <input
                      id="help-email"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="input pl-10"
                      placeholder="you@college.edu"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="message" className="label">Message</label>
                  <textarea
                    id="message"
                    required
                    rows={4}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className="input h-auto resize-y py-2"
                    placeholder="How can we help?"
                  />
                </div>
                <button type="submit" className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring">
                  <Send className="w-4 h-4" />
                  Send message
                </button>
              </form>
            )}
            <p className="mt-4 text-xs text-text-secondary">
              Note: the contact form is a front-end demo for now. Use your institution's helpdesk email for urgent issues.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
