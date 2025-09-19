# Contributing to Incident.io Heatmap Monitoring Dashboard

Thank you for your interest in contributing to the Incident.io Heatmap Monitoring Dashboard! We welcome contributions from the community and are excited to see what you can help us build.

## 🚀 Getting Started

### Prerequisites

Before you begin, ensure you have the following installed:
- **Node.js 18+** and npm
- **Git** for version control
- A code editor (we recommend VS Code)

### Development Setup

1. **Fork the repository** on GitHub
2. **Clone your fork** locally:
   ```bash
   git clone https://github.com/your-username/incident-io-heatmap-monitoring.git
   cd incident-io-heatmap-monitoring
   ```

3. **Install dependencies**:
   ```bash
   npm run install:all
   ```

4. **Set up environment variables**:
   ```bash
   cd apps/api
   cp .env.example .env
   # Edit .env with your incident.io credentials
   ```

5. **Start the development servers**:
   ```bash
   npm run dev
   ```

## 📝 Code Style and Standards

### TypeScript & Code Quality
- **TypeScript**: All code must be written in TypeScript with proper typing
- **ESLint**: Code must pass ESLint checks (`npm run lint`)
- **Prettier**: Code must be formatted with Prettier (`npm run format`)
- **Type Safety**: Avoid `any` types; use proper TypeScript types

### Coding Standards
- Use **functional components** with React hooks
- Follow **modern async/await** patterns instead of callbacks
- Use **meaningful variable and function names**
- Add **JSDoc comments** for complex functions
- Keep **functions small and focused** (single responsibility)

### File Organization
```
apps/
├── api/
│   ├── src/
│   │   ├── config/       # Configuration files
│   │   ├── routes/       # API route handlers
│   │   ├── services/     # Business logic
│   │   ├── types/        # TypeScript type definitions
│   │   └── ...
└── web/
    ├── src/
    │   ├── app/          # Next.js app directory
    │   ├── components/   # React components
    │   └── lib/          # Utility functions
```

## 🔧 Development Workflow

### Making Changes

1. **Create a feature branch**:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes** following the coding standards

3. **Test your changes**:
   ```bash
   npm run lint          # Check code style
   npm run type-check    # Verify TypeScript
   npm run build         # Ensure everything builds
   ```

4. **Commit your changes**:
   ```bash
   git add .
   git commit -m "feat: add your feature description"
   ```

### Commit Message Format
We follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

- `feat:` - New features
- `fix:` - Bug fixes
- `docs:` - Documentation changes
- `style:` - Code style changes (formatting, etc.)
- `refactor:` - Code refactoring
- `test:` - Adding or updating tests
- `chore:` - Maintenance tasks

Examples:
```
feat: add real-time SLA countdown timers
fix: resolve SSE connection timeout issues
docs: update API endpoint documentation
```

## 🧪 Testing

### Running Tests
```bash
# Run all tests
npm run test

# Run tests for specific workspace
npm run test --workspace=@incident-dashboard/api
npm run test --workspace=@incident-dashboard/web
```

### Writing Tests
- **Unit tests** for business logic and utility functions
- **Integration tests** for API endpoints
- **Component tests** for React components
- Place test files adjacent to the code they test with `.test.ts` or `.test.tsx` extension

## 📋 Pull Request Process

### Before Submitting
1. **Ensure all tests pass**: `npm run test`
2. **Code passes linting**: `npm run lint`
3. **TypeScript compiles**: `npm run build`
4. **Update documentation** if needed
5. **Add tests** for new features

### Pull Request Guidelines
1. **Create a pull request** against the `main` branch
2. **Fill out the PR template** with:
   - Description of changes
   - Related issue numbers
   - Testing instructions
   - Screenshots (for UI changes)

3. **Keep PRs focused** - one feature or fix per PR
4. **Respond to feedback** promptly and make requested changes

### Review Process
- All PRs require at least one approval
- Automated checks must pass (linting, tests, build)
- Maintainers will review code for quality and consistency
- Changes may be requested before merging

## 🐛 Reporting Issues

### Bug Reports
When reporting bugs, please include:
- **Clear description** of the issue
- **Steps to reproduce** the problem
- **Expected vs actual behavior**
- **Environment details** (OS, Node.js version, browser)
- **Screenshots or logs** if applicable

### Feature Requests
For new features, please include:
- **Clear description** of the proposed feature
- **Use case and motivation**
- **Possible implementation approach**
- **Examples or mockups** if applicable

## 🎯 Areas for Contribution

### High-Priority Areas
- **Performance optimizations** for heatmap rendering
- **Additional chart types** for analytics dashboard
- **Mobile responsiveness** improvements
- **Accessibility enhancements** (ARIA labels, keyboard navigation)
- **Documentation improvements**

### Backend Contributions
- **Database optimizations** for incident queries
- **Caching strategies** for API responses
- **Error handling improvements**
- **Additional incident.io API integrations**

### Frontend Contributions
- **UI/UX improvements** following professional dashboard patterns
- **New visualization components**
- **Dark/light theme enhancements**
- **Real-time update optimizations**

## 📚 Resources

### Technology Documentation
- [incident.io API Docs](https://docs.incident.io/)
- [Next.js Documentation](https://nextjs.org/docs)
- [Fastify Documentation](https://www.fastify.io/docs/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Tailwind CSS](https://tailwindcss.com/docs)

### Project-Specific Resources
- [Architecture Decision Records](docs/adr/) (if we add them)
- [API Reference](README.md#api-endpoints)
- [Environment Setup](README.md#installation)

## 💬 Community and Support

### Getting Help
- **GitHub Issues**: For bug reports and feature requests
- **GitHub Discussions**: For questions and general discussion
- **Code Comments**: Check inline documentation for implementation details

### Code of Conduct
We follow a standard code of conduct:
- Be respectful and inclusive
- Provide constructive feedback
- Focus on what's best for the community
- Show empathy towards other contributors

## 🙏 Recognition

Contributors will be recognized in:
- README.md contributor section
- Release notes for significant contributions
- GitHub contributor graphs

---

**Thank you for contributing to the Incident.io Heatmap Monitoring Dashboard!** 

Your contributions help make incident management better for everyone. 🚀
