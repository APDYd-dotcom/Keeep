<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query';
import { useIntervalFn } from '@vueuse/core';
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/ui/BaseButton.vue';
import { useMe } from '@/composables/useMe';
import { billingApi, goToStripe } from '@/features/billing/api';
import { FREE_FEATURES, PRICE_LABELS, PRO_FEATURES, formatDate, isPro } from '@/features/billing/plan';
import { ApiError } from '@/lib/api';

const route = useRoute();
const router = useRouter();
const qc = useQueryClient();
const { data: me, isPending } = useMe();

const interval = ref<'month' | 'year'>('month');
const busy = ref<'checkout' | 'portal'>();
const error = ref<string>();

async function redirect(kind: 'checkout' | 'portal') {
  error.value = undefined;
  busy.value = kind;
  try {
    const { url } = kind === 'checkout' ? await billingApi.checkout(interval.value) : await billingApi.portal();
    goToStripe(url); // keeps the button busy while the browser leaves
  } catch (err) {
    busy.value = undefined;
    error.value =
      err instanceof ApiError && err.code === 'BILLING_NOT_CONFIGURED'
        ? 'Payments aren’t set up on this server yet.'
        : err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.';
  }
}

// Back from Checkout: the plan flips when Stripe's webhook lands, usually within seconds.
const checkout = computed(() => route.query.checkout);
const waited = ref(0);
const { pause } = useIntervalFn(
  () => {
    waited.value += 2;
    if (isPro(me.value) || waited.value > 40) return pause();
    void qc.invalidateQueries({ queryKey: ['me'] });
  },
  2000,
  { immediate: checkout.value === 'success' },
);
watch(
  () => isPro(me.value),
  (pro) => {
    if (pro && checkout.value === 'success') {
      void qc.invalidateQueries({ queryKey: ['stats'] });
      void router.replace({ query: {} });
    }
  },
);

const status = computed(() => me.value?.subscriptionStatus);
</script>

<template>
  <section class="mx-auto max-w-3xl px-4 py-8">
    <RouterLink :to="{ name: 'dashboard' }" class="text-sm text-slate-500 hover:text-slate-800">← Library</RouterLink>
    <h1 class="mt-2 text-2xl font-bold tracking-tight">Plan &amp; billing</h1>

    <p v-if="checkout === 'success' && !isPro(me)" role="status" class="mt-4 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700">
      <template v-if="waited <= 40">Payment received. Activating Pro…</template>
      <template v-else>Payment received. Pro is taking longer than usual to activate; refresh in a minute.</template>
    </p>
    <p v-if="checkout === 'cancel'" class="mt-4 rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-700">
      Checkout cancelled. You haven’t been charged.
    </p>
    <p v-if="error" role="alert" class="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{{ error }}</p>

    <div v-if="isPending" class="mt-6 h-48 animate-pulse rounded-xl bg-slate-200/60" />

    <!-- Pro: subscription summary + portal -->
    <div v-else-if="isPro(me)" class="mt-6 rounded-xl bg-white p-6 ring-1 ring-slate-200">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p class="text-lg font-semibold">Keeep Pro <span aria-hidden="true">✨</span></p>
          <p class="mt-1 text-sm text-slate-600">
            <template v-if="status === 'past_due'">
              <span class="font-medium text-red-700">⚠ Payment failed.</span> Update your card to keep Pro.
            </template>
            <template v-else-if="me?.cancelAtPeriodEnd">
              Cancelled. Pro stays active until {{ formatDate(me.currentPeriodEnd) }}, then you move to Free and keep all your items.
            </template>
            <template v-else-if="status === 'trialing'">Trial until {{ formatDate(me?.currentPeriodEnd ?? null) }}.</template>
            <template v-else-if="me?.currentPeriodEnd">Renews on {{ formatDate(me.currentPeriodEnd) }}.</template>
          </p>
        </div>
        <BaseButton v-if="me?.hasBillingAccount" :loading="busy === 'portal'" @click="redirect('portal')">
          Manage billing
        </BaseButton>
      </div>
      <p class="mt-4 text-xs text-slate-500">Invoices, payment method and cancellation are handled securely by Stripe.</p>
    </div>

    <!-- Free: plan comparison -->
    <template v-else>
      <div class="mt-6 flex justify-center">
        <div class="inline-flex rounded-full bg-slate-100 p-1 text-sm" role="radiogroup" aria-label="Billing period">
          <button
            v-for="opt in [{ v: 'month', l: 'Monthly' }, { v: 'year', l: 'Yearly' }] as const"
            :key="opt.v"
            type="button"
            role="radio"
            :aria-checked="interval === opt.v"
            class="rounded-full px-4 py-1.5 font-medium"
            :class="interval === opt.v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'"
            @click="interval = opt.v"
          >
            {{ opt.l }}
          </button>
        </div>
      </div>

      <div class="mt-6 grid gap-4 sm:grid-cols-2">
        <div class="rounded-xl bg-white p-6 ring-1 ring-slate-200">
          <p class="font-semibold">Free</p>
          <p class="mt-1 text-sm text-slate-500">Your current plan</p>
          <ul class="mt-4 space-y-2 text-sm text-slate-700">
            <li v-for="f in FREE_FEATURES" :key="f">✓ {{ f }}</li>
          </ul>
        </div>
        <div class="rounded-xl bg-white p-6 ring-2 ring-brand-600">
          <p class="font-semibold">Pro <span aria-hidden="true">✨</span></p>
          <p class="mt-1 text-sm text-slate-500">
            <template v-if="PRICE_LABELS[interval]">
              <span class="text-2xl font-semibold text-slate-900">{{ PRICE_LABELS[interval] }}</span>
              / {{ interval }}
            </template>
            <template v-else>Billed {{ interval === 'month' ? 'monthly' : 'yearly' }}</template>
          </p>
          <ul class="mt-4 space-y-2 text-sm text-slate-700">
            <li v-for="f in PRO_FEATURES" :key="f">✓ {{ f }}</li>
          </ul>
          <BaseButton class="mt-6" block :loading="busy === 'checkout'" @click="redirect('checkout')">Upgrade to Pro</BaseButton>
          <p class="mt-2 text-center text-xs text-slate-500">Cancel anytime. Your items are never deleted.</p>
        </div>
      </div>
    </template>
  </section>
</template>
