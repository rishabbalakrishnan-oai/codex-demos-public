export function summarizePullRequests(pullRequests) {
  return pullRequests.map((pullRequest) => ({
    number: pullRequest.number,
    title: pullRequest.title,
    commentCount: pullRequest.comments.length,
  }));
}

export function summarizePullRequestDetail(pullRequest) {
  return {
    number: pullRequest.number,
    title: pullRequest.title,
    body: pullRequest.body,
    commentCount: pullRequest.comments.length,
  };
}
