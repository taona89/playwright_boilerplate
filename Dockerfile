# Everything the tests need: Node.js, the three browsers and the project's packages.
# Keep the tag equal to the @playwright/test version in package-lock.json.
FROM mcr.microsoft.com/playwright:v1.59.1-noble
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
# compose.yaml mounts the project here, owned by another user, and Git refuses that by default
RUN git config --global --add safe.directory /app
CMD ["npm", "run", "test:affected"]
