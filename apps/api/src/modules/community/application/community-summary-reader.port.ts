export interface CommunitySummaryReader {
  countVisibleByArticle(articleId: string): Promise<number>;
}
