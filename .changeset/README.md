# Changesets

Run `pnpm changeset` for every publishable change. Choose `@alperreha/compozer`, select the semantic
version bump, and describe the public change. Before publishing, run `pnpm version-packages`, commit
the generated version and changelog, create a matching GitHub release, then let the npm workflow
publish the package.
