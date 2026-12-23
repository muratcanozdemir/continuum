# One entry point for what the README lists. Run `make help`.
.PHONY: help test cover browser check book serve table ci

help: ## list the targets
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | sed 's/:.*## /\t/'

test: ## unit and book tests
	node --test tests/*.test.mjs

cover: ## tests with coverage; fails below 95% of lines
	node --test --experimental-test-coverage --test-coverage-lines=95 --test-coverage-exclude='tests/**' tests/*.test.mjs

browser: ## build the book and drive the labs in headless Chrome
	mdbook build
	SITE=book node --test tests/browser.mjs

check: ## every module parses
	@for f in $$(find doc/lab tests -name '*.mjs'); do node --check $$f || exit 1; done

table: ## rewrite the convergence tables in the pages from the code
	node tests/table.mjs

book: ## build the site into book/
	mdbook build

serve: ## preview the site
	mdbook serve --open

ci: check cover browser ## everything CI runs
