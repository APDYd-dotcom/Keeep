// Deterministic tag suggestions from the source and keywords. (AI suggestions = Pro, later.)

const SOURCE_TAGS: Record<string, string[]> = {
  youtube: ['video'],
  tiktok: ['video'],
  github: ['github'],
  stackoverflow: ['stackoverflow'],
  devto: ['article'],
  medium: ['article'],
  mdn: ['docs'],
  npm: ['npm'],
};

// tag -> patterns (matched on word boundaries, case-insensitive)
const KEYWORDS: [string, RegExp][] = [
  // bare "js"/"ts" only as standalone words, not the ".js" in "vue.js"
  ['javascript', /\b(javascript|ecmascript)\b|(?<![.\w-])js\b/],
  ['typescript', /\btypescript\b|(?<![.\w-])ts\b/],
  ['vue', /\b(vue|vue\.?js|vuejs|nuxt)\b/],
  ['react', /\b(react|react\.?js|next\.?js)\b/],
  ['angular', /\bangular\b/],
  ['svelte', /\bsvelte(kit)?\b/],
  ['node', /\b(node\.?js|nodejs|deno|bun)\b/],
  ['python', /\b(python|django|flask|fastapi)\b/],
  ['rust', /\brust(lang)?\b/],
  ['golang', /\b(golang)\b/],
  ['java', /\b(java|spring boot|kotlin)\b/],
  ['php', /\b(php|laravel|symfony)\b/],
  ['css', /\b(css|tailwind(css)?|sass|flexbox|grid layout)\b/],
  ['html', /\bhtml5?\b/],
  ['sql', /\b(sql|postgres(ql)?|mysql|sqlite)\b/],
  ['docker', /\b(docker|dockerfile|containers?)\b/],
  ['kubernetes', /\b(kubernetes|k8s)\b/],
  ['devops', /\b(ci\/cd|devops|github actions|terraform)\b/],
  ['git', /\bgit\b/],
  ['linux', /\b(linux|bash|shell scripting)\b/],
  ['ai', /\b(ai|llm|llms|gpt|chatgpt|openai|claude|anthropic|gemini|machine learning|prompt engineering)\b/],
  ['security', /\b(security|owasp|xss|csrf|authentication)\b/],
  ['testing', /\b(testing|unit tests?|vitest|jest|playwright|cypress)\b/],
  ['design', /\b(ui design|ux|figma|design system)\b/],
  ['api', /\b(rest api|graphql|api design)\b/],
  ['career', /\b(career|interview|resume|job search)\b/],
];

export function suggestTags(source: string, ...texts: (string | null | undefined)[]): string[] {
  const haystack = texts.filter(Boolean).join(' ').toLowerCase();
  const tags = new Set(SOURCE_TAGS[source] ?? []);
  for (const [tag, re] of KEYWORDS) {
    if (re.test(haystack)) tags.add(tag);
  }
  return [...tags].slice(0, 6);
}
