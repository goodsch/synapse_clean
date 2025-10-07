/**
 * Request Validation Middleware
 * Validates request body, query, and params
 */

/**
 * Validate request against schema
 */
function validateRequest(schema) {
  return (req, res, next) => {
    const errors = [];

    // Validate body
    if (schema.body) {
      const bodyErrors = validateObject(req.body, schema.body, 'body');
      errors.push(...bodyErrors);
    }

    // Validate query
    if (schema.query) {
      const queryErrors = validateObject(req.query, schema.query, 'query');
      errors.push(...queryErrors);
    }

    // Validate params
    if (schema.params) {
      const paramErrors = validateObject(req.params, schema.params, 'params');
      errors.push(...paramErrors);
    }

    if (errors.length > 0) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Request validation failed',
        errors,
      });
    }

    next();
  };
}

/**
 * Validate object against schema
 */
function validateObject(obj, schema, location) {
  const errors = [];

  for (const [key, rules] of Object.entries(schema)) {
    const value = obj[key];

    // Required check
    if (rules.required && (value === undefined || value === null || value === '')) {
      errors.push({
        location,
        field: key,
        message: `${key} is required`,
      });
      continue;
    }

    // Skip validation if not required and value is missing
    if (!rules.required && (value === undefined || value === null)) {
      continue;
    }

    // Type check
    if (rules.type && typeof value !== rules.type) {
      // Special handling for numbers from query strings
      if (rules.type === 'number' && location === 'query' && !isNaN(value)) {
        obj[key] = parseFloat(value);
        continue;
      }

      errors.push({
        location,
        field: key,
        message: `${key} must be of type ${rules.type}`,
      });
      continue;
    }

    // String validations
    if (rules.type === 'string') {
      if (rules.minLength && value.length < rules.minLength) {
        errors.push({
          location,
          field: key,
          message: `${key} must be at least ${rules.minLength} characters`,
        });
      }

      if (rules.maxLength && value.length > rules.maxLength) {
        errors.push({
          location,
          field: key,
          message: `${key} must not exceed ${rules.maxLength} characters`,
        });
      }

      if (rules.pattern && !rules.pattern.test(value)) {
        errors.push({
          location,
          field: key,
          message: `${key} format is invalid`,
        });
      }

      if (rules.enum && !rules.enum.includes(value)) {
        errors.push({
          location,
          field: key,
          message: `${key} must be one of: ${rules.enum.join(', ')}`,
        });
      }
    }

    // Number validations
    if (rules.type === 'number') {
      const numValue = parseFloat(value);

      if (rules.min !== undefined && numValue < rules.min) {
        errors.push({
          location,
          field: key,
          message: `${key} must be at least ${rules.min}`,
        });
      }

      if (rules.max !== undefined && numValue > rules.max) {
        errors.push({
          location,
          field: key,
          message: `${key} must not exceed ${rules.max}`,
        });
      }
    }

    // Array validations
    if (rules.type === 'array') {
      if (!Array.isArray(value)) {
        errors.push({
          location,
          field: key,
          message: `${key} must be an array`,
        });
        continue;
      }

      if (rules.minItems && value.length < rules.minItems) {
        errors.push({
          location,
          field: key,
          message: `${key} must contain at least ${rules.minItems} items`,
        });
      }

      if (rules.maxItems && value.length > rules.maxItems) {
        errors.push({
          location,
          field: key,
          message: `${key} must not exceed ${rules.maxItems} items`,
        });
      }
    }

    // Object validations
    if (rules.type === 'object' && rules.properties) {
      const nestedErrors = validateObject(value, rules.properties, `${location}.${key}`);
      errors.push(...nestedErrors);
    }
  }

  return errors;
}

module.exports = { validateRequest };