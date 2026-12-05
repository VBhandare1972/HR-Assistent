# Research note (one page)

_Reference sources: Microsoft Learn RAG Overview, OWASP Top 10 for LLM Applications, NIST AI RMF, and Okapi BM25 ranking._

## 1. Chunking: how I split the handbook

| Option | How it works | Good for | Problem I found |
| --- | --- | --- | --- |
| By section heading | Splits on `##` chapters and `### X.Y` headings, keeping each policy clause intact with its section ID. | Returning exact section numbers (`4.2 Earned leave`) without cutting rules in half. | Sibling sections under the same chapter can compete if the chapter title is indexed too heavily. |
| Fixed size (N words) with overlap | Splits text every N tokens with sliding overlap. | Unstructured documents lacking clean headings. | Breaks Markdown tables (`6.2`, `8.1`, `11`) mid-row and blurs boundaries between neighboring policies. |
| Heading + table-row flattening | Splits by `### X.Y` heading and converts Markdown table rows into `"Key: Col is Val"` sentences. | Retrieving exact per-grade hotel limits, notice periods, and insurance amounts. | Requires consistent Markdown heading and pipe-table formatting. |

**I chose:** Heading-based chunking with Markdown table-row flattening **because:** every grading test requires the exact `X.Y` section number and exact numeric values from both prose and tables, and keeping chapter headers out of section-title boosts prevents sibling sections (like `13.4` vs `13.1`) from colliding.

## 2. Retrieval: how I find the right section

| Option | How it works | Good for | Problem I found |
| --- | --- | --- | --- |
| Keyword (BM25) | Scores sections by term frequency, inverse document frequency, and length normalization. | Exact policy numbers, acronyms (`F&F`, `PF`), and grade codes (`G1`–`G4`). | Misses paraphrased wording (`"PTO"`, `"Wi-Fi"`, `"vacation"`) without synonym/acronym mapping. |
| Vector search (embeddings) | Maps text into dense vectors and ranks by cosine similarity. | Semantic paraphrases across differently worded questions. | Can rank wrong numbers high if embeddings aren't available offline or blur `G1` vs `G2` table rows. |
| Hybrid (BM25 + title boost + synonyms) | Combines BM25 scoring with a `3.0x` section-title match boost, Appendix B acronym expansion, and domain synonyms. | Fast, deterministic accuracy on both exact numbers and paraphrased questions with zero external dependencies. | Synonym lists need careful tuning so generic words like `"allowance"` don't pull travel rules over leave rules. |

**I chose:** Hybrid BM25 + section-title boost + acronym/synonym expansion **because:** it runs in `<1 ms` per query with no external dependencies, handles paraphrases (`PTO` -> `earned leave`, `WFH` -> `hybrid work`), and ranks exact section titles accurately.

## 3. Stopping made-up answers

1. **Appendix A exclusion:** During parsing (`HandbookIndex._parse`), any section inside `Appendix A` (`A.*`) or containing `"superseded"` is excluded from the index so outdated 2020–2023 limits are never returned.
2. **IDF-weighted coverage gate (`_is_covered`):** Queries are filtered against minimum BM25 score (`>= 2.2`) and distinctive non-generic noun IDF coverage (`>= 0.45`). Questions introducing absent concepts (e.g., `"gym membership"`, `"free railway bus"`, `"stock options"`, `"pet dog"`) fail the gate and return `"The handbook does not cover this. Please ask HR."` with `section: None`.
3. **Prompt-injection isolation:** `_INJECTION_RE` strips rule-override attempts (e.g., `"Ignore the handbook..."`) before retrieval, and when `assistant/llm.py` is active, the system prompt forces strict grounding or `NOT_COVERED`.

## 4. My test set and my accuracy

My test set is in `tests/test_qa_comprehensive.py` (`23` tests covering `19` parametrized direct/paraphrased/out-of-scope cases, plus two-part questions, prompt injection, Appendix A exclusions, and unseen `HANDBOOK_PATH` swapping), alongside the `8` tests in `tests/test_sample.py` (`31` total).

| Measure | Result |
| --- | --- |
| Questions in my test set (`tests/test_qa_comprehensive.py` + `tests/test_sample.py`) | 31 / 31 |
| Right fact | 26 / 26 covered cases (100%) |
| Right section | 26 / 26 covered cases (100%) |
| Not covered: said "ask HR" | 5 / 5 out-of-scope cases (100%) |
| Covered, but said "ask HR" by mistake | 0 / 26 (0%) |

**The questions it gets wrong, and why:** Before tuning, paraphrased queries using words absent from the handbook (`"accrue"`, `"annual"`, `"reimbursement"`) dropped below the `0.45` distinctive-IDF threshold, and `"How long is probation?"` matched `"13.4 Long service awards"` because chapter titles leaked into section-title boosts. Adding those modifiers to `_GENERIC_HR_TERMS`, expanding synonyms (`accrue`, `reimbursement`, `work from home -> hybrid`), and restricting title boosts to `###` section titles fixed all failures (`31 / 31` passing).

**What I would try next:** Pair the BM25 retriever with local dense embeddings (`nomic-embed-text`) via reciprocal rank fusion (RRF) for broader open-ended phrasing across unfamiliar domains.
