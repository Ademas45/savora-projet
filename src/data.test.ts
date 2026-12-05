import { describe, expect, it } from 'vitest';
import { courseDetails, defaultCourseFaq, products } from './data';

const formations = products.filter(product => product.category === 'Formation');

describe('courseDetails', () => {
  it('couvre chaque formation locale', () => {
    for (const formation of formations) {
      expect(courseDetails[formation.slug], formation.slug).toBeDefined();
    }
  });

  it('fournit un contenu complet pour chaque formation', () => {
    for (const [slug, detail] of Object.entries(courseDetails)) {
      expect(detail.lead.trim().length, slug).toBeGreaterThan(0);
      expect(detail.paragraphs.length, slug).toBeGreaterThan(0);
      expect(detail.audience.length, slug).toBeGreaterThan(0);
      expect(detail.outcomes.length, slug).toBeGreaterThan(0);
      expect(detail.lessons.length, slug).toBeGreaterThan(0);
      expect(detail.includes.length, slug).toBeGreaterThan(0);
      expect(detail.faq.length, slug).toBeGreaterThan(0);
    }
  });

  it('ne laisse aucune question ou reponse vide', () => {
    for (const [slug, detail] of Object.entries(courseDetails)) {
      for (const item of detail.faq) {
        expect(item.question.trim().length, slug).toBeGreaterThan(0);
        expect(item.answer.trim().length, slug).toBeGreaterThan(0);
      }
    }
  });

  it('fournit une FAQ de repli', () => {
    expect(defaultCourseFaq.length).toBeGreaterThan(0);
    for (const item of defaultCourseFaq) {
      expect(item.question.trim().length).toBeGreaterThan(0);
      expect(item.answer.trim().length).toBeGreaterThan(0);
    }
  });
});
