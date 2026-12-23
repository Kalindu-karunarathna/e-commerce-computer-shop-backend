function formatIssues(issues, fallbackField) {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : fallbackField,
    message: issue.message,
  }));
}

export function validate({ body, params, query } = {}) {
  return (req, res, next) => {
    const errors = [];

    if (params) {
      const result = params.safeParse(req.params);
      if (!result.success) {
        errors.push(...formatIssues(result.error.issues, "params"));
      } else {
        Object.assign(req.params, result.data);
      }
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (!result.success) {
        errors.push(...formatIssues(result.error.issues, "query"));
      } else {
        req.validatedQuery = result.data;
      }
    }

    if (body) {
      const result = body.safeParse(req.body ?? {});
      if (!result.success) {
        errors.push(...formatIssues(result.error.issues, "body"));
      } else {
        req.body = result.data;
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        message: "validation failed",
        errors,
      });
    }

    return next();
  };
}
