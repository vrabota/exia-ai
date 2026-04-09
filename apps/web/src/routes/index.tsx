import { createFileRoute } from '@tanstack/react-router';
import { motion } from 'framer-motion';
import { useState } from 'react';
import {
  Zap, BarChart3, MessageCircle, Shield, ChevronDown, ChevronUp,
  TrendingDown, Target, ArrowRight, Check,
} from 'lucide-react';

import LandingNav from '@/components/landing/LandingNav';

export const Route = createFileRoute('/')({
  component: Landing,
});

const fadeUp = {
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6 },
};

function Landing() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const features = [
    { icon: TrendingDown, title: 'Revenue at Risk Dashboard', desc: "See how much money you're leaving on the table from dropped leads and slow responses." },
    { icon: Zap, title: 'AI Action Queue', desc: 'Prioritised to-do list with ready-to-send messages crafted by AI for each conversation.' },
    { icon: MessageCircle, title: 'Conversation Intelligence', desc: 'Every chat analysed for intent, quality, drop-offs, and conversion probability.' },
    { icon: Target, title: 'Response Quality Scoring', desc: 'Know which team members are closing deals vs losing them with objective scores.' },
    { icon: BarChart3, title: 'Daily Intelligence Report', desc: 'Morning briefing delivered to your phone so you know exactly what to do today.' },
  ];

  const plans = [
    { name: 'Starter', price: 79, features: ['1 channel', '200 conversations/mo', 'Daily reports', 'Action queue', 'Email support'] },
    { name: 'Growth', price: 199, popular: true, features: ['Both channels', 'Unlimited conversations', 'Team performance view', 'Real-time alerts', 'Priority support'] },
    { name: 'Professional', price: 399, features: ['Multiple locations', 'API access', 'Custom AI models', 'White-label options', 'Dedicated manager'] },
  ];

  const faqs = [
    { q: 'Is my data safe?', a: 'Absolutely. We use read-only access to your messaging accounts. We never send messages on your behalf. All data is encrypted at rest and in transit with bank-level security.' },
    { q: 'Will this message my leads?', a: 'No. Exia AI is read-only — we analyse conversations and suggest messages, but you always send them yourself through your normal apps.' },
    { q: 'What channels do you support?', a: "Currently Instagram DMs and WhatsApp Business. We're adding Facebook Messenger and SMS soon." },
    { q: 'How long does setup take?', a: 'About 2 minutes. Connect your accounts, set your business details, and our AI starts analysing immediately.' },
    { q: 'Can I cancel anytime?', a: "Yes. No contracts, no commitments. Cancel anytime from your settings and you'll keep access until the end of your billing period." },
  ];

  const industries = ['Medical Aesthetics', 'Real Estate', 'Wedding Services', 'Fitness', 'Home Services', 'Coaching', 'E-commerce'];

  return (
    <div className="min-h-screen bg-background">
      <LandingNav />

      {/* Hero */}
      <section className="relative overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-28">
        <div className="relative mx-auto max-w-4xl px-4 text-center">
          <motion.h1 {...fadeUp} className="text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-6xl lg:text-7xl">
            Know exactly how much money is sitting in your inbox.{' '}
            <span className="gradient-text">Stop guessing — start tracking every lead's value.</span>
          </motion.h1>
          <motion.p {...fadeUp} transition={{ duration: 0.6, delay: 0.15 }} className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Get visibility into active opportunities, team performance, and missed revenue across Instagram and WhatsApp.
          </motion.p>
          <motion.div {...fadeUp} transition={{ duration: 0.6, delay: 0.3 }} className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <a href="/signup" className="rounded-xl bg-primary px-8 py-3.5 text-sm font-semibold text-primary-foreground shadow-card hover:bg-secondary transition-all">
              Start Free Trial
            </a>
            <button
              onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
              className="flex items-center gap-2 rounded-xl border border-border bg-card px-8 py-3.5 text-sm font-semibold text-foreground hover:bg-muted transition-all"
            >
              See How It Works
            </button>
          </motion.div>
        </div>
      </section>

      {/* Problem Statement */}
      <section className="py-20">
        <div className="mx-auto max-w-5xl px-4">
          <motion.p {...fadeUp} className="text-center text-lg text-muted-foreground max-w-2xl mx-auto">
            Your team handles leads through DMs. Some go cold. Some get weak replies. You never know how much money is slipping through.
          </motion.p>
          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {[
              { stat: '67%', desc: 'of DM leads never get a follow-up' },
              { stat: '$14,200', desc: 'avg monthly revenue lost' },
              { stat: '18 hours', desc: 'avg response time' },
            ].map((item, i) => (
              <motion.div key={i} {...fadeUp} transition={{ duration: 0.6, delay: i * 0.1 }} className="glass-card p-6 text-center">
                <div className="text-3xl font-bold text-danger">{item.stat}</div>
                <div className="mt-2 text-sm text-muted-foreground">{item.desc}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20">
        <div className="mx-auto max-w-5xl px-4">
          <motion.h2 {...fadeUp} className="text-center text-3xl font-bold text-foreground sm:text-4xl">How It Works</motion.h2>
          <div className="mt-16 grid gap-8 sm:grid-cols-3">
            {[
              { step: '1', title: 'Connect', desc: 'Link Instagram and WhatsApp in one click', icon: Shield },
              { step: '2', title: 'Analyse', desc: 'AI reads every conversation and detects missed revenue', icon: BarChart3 },
              { step: '3', title: 'Recover', desc: 'Get prioritised actions with AI-written follow-up messages', icon: Zap },
            ].map((item, i) => (
              <motion.div key={i} {...fadeUp} transition={{ duration: 0.6, delay: i * 0.15 }} className="glass-card p-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl gradient-brand text-white text-lg font-bold">
                  {item.step}
                </div>
                <h3 className="mt-5 text-xl font-semibold text-foreground">{item.title}</h3>
                <p className="mt-3 text-sm text-muted-foreground">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20">
        <div className="mx-auto max-w-5xl px-4">
          <motion.h2 {...fadeUp} className="text-center text-3xl font-bold text-foreground sm:text-4xl">Key Features</motion.h2>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <motion.div key={i} {...fadeUp} transition={{ duration: 0.6, delay: i * 0.1 }} className="glass-card-hover p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10">
                  <f.icon className="h-5 w-5 text-secondary" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Industries */}
      <section className="py-16">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <motion.h2 {...fadeUp} className="text-2xl font-bold text-foreground">Built for Lead-Driven Businesses</motion.h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {industries.map((ind, i) => (
              <motion.span key={i} {...fadeUp} transition={{ duration: 0.4, delay: i * 0.05 }}
                className="rounded-full border border-border bg-card px-4 py-2 text-sm text-muted-foreground">
                {ind}
              </motion.span>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20">
        <div className="mx-auto max-w-5xl px-4">
          <motion.h2 {...fadeUp} className="text-center text-3xl font-bold text-foreground sm:text-4xl">Simple Pricing</motion.h2>
          <motion.p {...fadeUp} transition={{ delay: 0.1 }} className="mt-4 text-center text-muted-foreground">
            7-day free trial on all plans. No credit card required.
          </motion.p>
          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            {plans.map((plan, i) => (
              <motion.div key={i} {...fadeUp} transition={{ duration: 0.6, delay: i * 0.1 }}
                className={`glass-card p-8 relative ${plan.popular ? 'ring-2 ring-secondary' : ''}`}>
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full gradient-brand px-4 py-1 text-xs font-semibold text-white">
                    Most Popular
                  </div>
                )}
                <h3 className="text-xl font-bold text-foreground">{plan.name}</h3>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold text-foreground">${plan.price}</span>
                  <span className="text-sm text-muted-foreground">/mo</span>
                </div>
                <ul className="mt-6 space-y-3">
                  {plan.features.map((f, j) => (
                    <li key={j} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Check className="h-4 w-4 text-success flex-shrink-0" />{f}
                    </li>
                  ))}
                </ul>
                <a href="/signup"
                  className={`mt-8 block rounded-xl px-4 py-3 text-center text-sm font-semibold transition-all ${
                    plan.popular
                      ? 'bg-primary text-primary-foreground shadow-card hover:bg-secondary'
                      : 'border border-border bg-card text-foreground hover:bg-muted'
                  }`}>
                  Start Free Trial
                </a>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20">
        <div className="mx-auto max-w-2xl px-4">
          <motion.h2 {...fadeUp} className="text-center text-3xl font-bold text-foreground sm:text-4xl">Frequently Asked Questions</motion.h2>
          <div className="mt-12 space-y-3">
            {faqs.map((faq, i) => (
              <motion.div key={i} {...fadeUp} transition={{ duration: 0.4, delay: i * 0.05 }} className="glass-card overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between p-5 text-left text-sm font-medium text-foreground hover:bg-muted/50 transition-colors"
                >
                  {faq.q}
                  {openFaq === i ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-5 text-sm text-muted-foreground leading-relaxed">
                    {faq.a}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <motion.h2 {...fadeUp} className="text-3xl font-bold text-foreground sm:text-4xl">Ready to stop losing revenue?</motion.h2>
          <motion.div {...fadeUp} transition={{ delay: 0.15 }} className="mt-8">
            <a href="/signup" className="inline-flex items-center gap-2 rounded-xl bg-primary px-8 py-3.5 text-sm font-semibold text-primary-foreground shadow-card hover:bg-secondary transition-all">
              Start Free Trial <ArrowRight className="h-4 w-4" />
            </a>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md gradient-brand">
              <Zap className="h-3 w-3 text-white" />
            </div>
            <span className="text-sm font-semibold text-foreground">Exia AI</span>
          </div>
          <p className="text-xs text-muted-foreground">© 2026 Exia AI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
