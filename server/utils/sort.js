const getSort = (query, allowedFields, defaultSort) => {
  if (!allowedFields.includes(query.sortBy)) return defaultSort;
  const direction = query.sortOrder === 'desc' ? -1 : 1;
  return { [query.sortBy]: direction, _id: direction };
};

module.exports = getSort;
