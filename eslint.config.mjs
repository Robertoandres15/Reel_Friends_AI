import { FlatCompat } from "@eslint/eslintrc"

const compat = new FlatCompat({ baseDirectory: import.meta.dirname })

// Problems that existed before the redesign are listed in eslint-suppressions.json.
// New ones fail. Run `eslint . --prune-suppressions` after replacing an old file.
const config = [
  {
    ignores: [".next/**", ".next-screens/**", "out/**", "design/**", "ios/**", "android/**", "public/**", "node_modules/**", "next-env.d.ts", "test-results/**"],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
]

export default config
