/**
 * PropParse Lite — Parser Orchestrator
 * Coordinates the full hybrid parsing pipeline:
 * Raw Text → Regex → LLM → Validation → Output
 */

import { RegexEngine } from './regex-engine.js';
import { LLMClient } from './llm-client.js';
import { Validator } from './validator.js';

export class Parser {
  constructor(port = 8321) {
    this.llmClient = new LLMClient(port);
    this.useLLM = false;
  }

  /**
   * Set whether LLM is available
   */
  setLLMAvailable(available) {
    this.useLLM = available;
  }

  /**
   * Parse a single WhatsApp message
   * @param {string} rawText - Raw message text
   * @returns {Promise<Object>} - Parsed property listing
   */
  async parseMessage(rawText) {
    const startTime = performance.now();

    // Step 1: Regex pre-processing
    const { preExtracted, cleanedText } = RegexEngine.extract(rawText);

    let result;

    if (this.useLLM) {
      try {
        // Step 2: LLM parsing with regex hints
        const llmResult = await this.llmClient.parse(cleanedText, preExtracted);

        // Step 3: Post-processing validation — merge regex + LLM
        result = Validator.validate(preExtracted, llmResult);
      } catch (error) {
        console.warn('LLM parsing failed, falling back to regex:', error);
        // Fallback: use regex-only results
        result = Validator.regexOnly(preExtracted);
      }
    } else {
      // No LLM available — use regex-only mode
      result = Validator.regexOnly(preExtracted);
    }

    const elapsed = performance.now() - startTime;
    result._parseTime = Math.round(elapsed);
    result._source = rawText.substring(0, 100);

    return result;
  }

  /**
   * Parse multiple messages (one per block, separated by double newlines)
   * @param {string} rawText - Multi-message text
   * @returns {Promise<Object[]>} - Array of parsed listings
   */
  async parseBatch(rawText) {
    // Split on double newlines or on lines that start with common separators
    const messages = rawText
      .split(/\n{2,}/)
      .map(m => m.trim())
      .filter(m => m.length > 10); // Filter out very short fragments

    const results = [];
    for (const msg of messages) {
      try {
        const result = await this.parseMessage(msg);
        results.push(result);
      } catch (error) {
        console.error('Failed to parse message:', error);
      }
    }

    return results;
  }

  /**
   * Check LLM server health
   */
  async checkHealth() {
    return this.llmClient.isHealthy();
  }
}
