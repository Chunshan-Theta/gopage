/**
 * 为 DOM 元素生成唯一且简洁的 CSS selector
 */
export function generateUniqueSelector(element: Element): string {
  // 1. 优先使用 ID
  if (element.id) {
    return `#${element.id}`;
  }

  // 2. 尝试使用有意义的 class
  if (element.className && typeof element.className === 'string') {
    const classes = element.className
      .split(' ')
      .filter((c) => c && !c.match(/^(hover|active|focus|js-)/)); // 过滤交互类
    
    if (classes.length > 0) {
      const selector = `.${classes.join('.')}`;
      // 检查唯一性
      if (isUnique(element, selector)) {
        return selector;
      }
    }
  }

  // 3. 使用标签 + 属性组合
  const tag = element.tagName.toLowerCase();
  
  // 尝试语义属性
  const semanticAttrs = ['itemprop', 'itemtype', 'role', 'data-testid'];
  for (const attr of semanticAttrs) {
    const value = element.getAttribute(attr);
    if (value) {
      const selector = `${tag}[${attr}="${value}"]`;
      if (isUnique(element, selector)) {
        return selector;
      }
    }
  }

  // 4. 生成路径选择器（最后手段）
  return generatePathSelector(element);
}

/**
 * 生成基于路径的选择器
 */
function generatePathSelector(element: Element): string {
  const path: string[] = [];
  let current: Element | null = element;

  while (current && current !== document.body) {
    let selector = current.tagName.toLowerCase();
    
    // 添加 nth-child 以确保唯一性
    if (current.parentElement) {
      const siblings = Array.from(current.parentElement.children);
      const sameTagSiblings = siblings.filter(
        (s) => s.tagName === current!.tagName
      );
      
      if (sameTagSiblings.length > 1) {
        const index = sameTagSiblings.indexOf(current) + 1;
        selector += `:nth-of-type(${index})`;
      }
    }
    
    path.unshift(selector);
    current = current.parentElement;
    
    // 限制深度避免过长
    if (path.length >= 5) break;
  }

  return path.join(' > ');
}

/**
 * 检查 selector 是否唯一
 */
function isUnique(element: Element, selector: string): boolean {
  try {
    const matches = document.querySelectorAll(selector);
    return matches.length === 1 && matches[0] === element;
  } catch {
    return false;
  }
}

/**
 * 优化 selector（简化冗余部分）
 */
export function optimizeSelector(selector: string): string {
  // 移除冗余的 body 前缀
  selector = selector.replace(/^body\s*>\s*/, '');
  
  // 简化连续的相同标签
  selector = selector.replace(/(\w+)\s*>\s*\1/g, '$1');
  
  return selector;
}

/**
 * 生成通用的列表项选择器
 */
export function generateListSelector(elements: Element[]): string {
  if (elements.length === 0) return '';

  // 找到共同的父元素
  const firstElement = elements[0];
  const commonParent = findCommonParent(elements);
  
  if (!commonParent) {
    return firstElement.tagName.toLowerCase();
  }

  // 生成相对于父元素的选择器
  const tag = firstElement.tagName.toLowerCase();
  const className = firstElement.className
    .toString()
    .split(' ')
    .filter((c) => {
      // 检查是否所有元素都有这个 class
      return elements.every((el) => el.classList.contains(c));
    })[0];

  if (className) {
    return `${tag}.${className}`;
  }

  return tag;
}

/**
 * 找到多个元素的共同父元素
 */
function findCommonParent(elements: Element[]): Element | null {
  if (elements.length === 0) return null;
  
  let parent: Element | null = elements[0].parentElement;
  
  while (parent) {
    const allInParent = elements.every((el) => parent!.contains(el));
    if (allInParent) return parent;
    parent = parent.parentElement;
  }
  
  return null;
}

