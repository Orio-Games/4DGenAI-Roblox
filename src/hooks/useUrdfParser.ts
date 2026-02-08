import { useState, useCallback } from 'react';

export interface UrdfJoint {
  name: string;
  type: string;
  parent: string;
  child: string;
  origin: { x: number; y: number; z: number };
  axis: { x: number; y: number; z: number };
  limits: { lower: number; upper: number };
}

export interface UrdfLink {
  name: string;
}

interface UrdfParserResult {
  joints: UrdfJoint[];
  links: UrdfLink[];
  parseUrdf: (urdfUrl: string) => Promise<{ links: UrdfLink[]; joints: UrdfJoint[] }>;
  isLoading: boolean;
  error: string | null;
}

/**
 * Hook to fetch and parse a URDF file into structured joint data.
 * Portable — no BabylonJS dependency.
 */
export function useUrdfParser(): UrdfParserResult {
  const [joints, setJoints] = useState<UrdfJoint[]>([]);
  const [links, setLinks] = useState<UrdfLink[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parseUrdfXml = useCallback((xmlString: string) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'text/xml');

    // Parse links
    const linkEls = doc.querySelectorAll('link');
    const parsedLinks: UrdfLink[] = Array.from(linkEls).map((el) => ({
      name: el.getAttribute('name') || '',
    }));

    // Parse joints
    const jointEls = doc.querySelectorAll('joint');
    const parsedJoints: UrdfJoint[] = Array.from(jointEls).map((el) => {
      const originEl = el.querySelector('origin');
      const axisEl = el.querySelector('axis');
      const limitEl = el.querySelector('limit');
      const parentEl = el.querySelector('parent');
      const childEl = el.querySelector('child');

      const axisStr = axisEl?.getAttribute('xyz') || '0 1 0';
      const [ax, ay, az] = axisStr.split(' ').map(Number);

      const lower = limitEl ? parseFloat(limitEl.getAttribute('lower') || '-3.14') : -3.14;
      const upper = limitEl ? parseFloat(limitEl.getAttribute('upper') || '3.14') : 3.14;

      const originXyz = originEl?.getAttribute('xyz') || '0 0 0';
      const [ox, oy, oz] = originXyz.split(' ').map(Number);

      return {
        name: el.getAttribute('name') || '',
        type: el.getAttribute('type') || 'revolute',
        parent: parentEl?.getAttribute('link') || '',
        child: childEl?.getAttribute('link') || '',
        origin: { x: ox, y: oy, z: oz },
        axis: { x: ax, y: ay, z: az },
        limits: { lower, upper },
      };
    });

    return { links: parsedLinks, joints: parsedJoints };
  }, []);

  const parseUrdf = useCallback(
    async (urdfUrl: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(urdfUrl);
        if (!res.ok) throw new Error(`Failed to fetch URDF: ${res.status}`);
        const xml = await res.text();
        const { links: parsedLinks, joints: parsedJoints } = parseUrdfXml(xml);
        setLinks(parsedLinks);
        setJoints(parsedJoints);
        return { links: parsedLinks, joints: parsedJoints };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'URDF parse error';
        setError(message);
        console.error('URDF parse error:', err);
        return { links: [], joints: [] };
      } finally {
        setIsLoading(false);
      }
    },
    [parseUrdfXml],
  );

  return { joints, links, parseUrdf, isLoading, error };
}
