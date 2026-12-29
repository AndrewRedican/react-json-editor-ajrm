import { Keyed } from './types';

function getType(identity: unknown){
    if(identity === null) return 'null';
    const it = typeof identity;
    if(it === 'object') if(Array.isArray(identity)) return 'array';
    return it;
}

function sameType(identityA: unknown, identityB: unknown){
    const typeA = getType(identityA); return typeA === getType(identityB) ? typeA : false;
}

function sameStructure(identityA: unknown, identityB: unknown){
    const typeMatch = sameType(identityA,identityB);
    if(typeMatch === false) return false;
    if(['array','object'].indexOf(typeMatch) > -1){
        const
            AKeys     = Object.keys(identityA as Keyed),
            BKeys     = Object.keys(identityB as Keyed),
            AKeyCount = AKeys.length,
            BKeyCount = BKeys.length;
        if(!(AKeyCount === BKeyCount)) return false;
        if(AKeyCount === 0) return true;
        for (var i = 0; i < AKeyCount; i++) {
            if(AKeys[i] !== BKeys[i]) return false;
        }
    }
    return typeMatch;
}

function identical(identityA: unknown, identityB: unknown): boolean {
    const structureMatch = sameStructure(identityA,identityB);
    if(structureMatch === false) return structureMatch;
    if(['array','object'].indexOf(structureMatch as string) === -1) return identityA === identityB;
    const Keys = Object.keys(identityA as Keyed), KeyCount = Keys.length;
    var childMatch = true;
    for(var i = 0; i < KeyCount; i++) {
        const Key = Keys[i], identicalMatch = identical((identityA as Keyed)[Key],(identityB as Keyed)[Key]);
        if(identicalMatch === false){ childMatch = identicalMatch; break; };
    }
    return childMatch;
}

function isIterable(identity: unknown){
    if(['array','object'].indexOf(getType(identity)) === -1) return false;
    if(Object.keys(identity as Keyed).length === 0) return false;
    return true;
}

function containsKeys(identity: unknown, keyList: string[]){
    const keyCount = keyList.length;
    if(keyCount === 0 || !isIterable(identity)) return false;
    const identitykeys = Object.keys(identity as Keyed);
    var result = true;
    for(var i = 0; i < keyCount; i++){
        const key = '' + keyList[i];
        if(identitykeys.indexOf(key) === -1){ result = false; break; }
    }
    return result;
}

function trim(identity: unknown, keyList: string[]){
    const identityType = getType(identity);
    if(['array','object'].indexOf(identityType) === -1) return undefined;
    const keyCount = keyList.length;
    if(keyCount === 0) return undefined;
    const source = identity as Keyed;
    if(identityType === 'object'){
        const picked = {} as Keyed;
        keyList.forEach(key => { if(key in source) picked[key] = source[key]; });
        return picked;
    }
    const listed: unknown[] = [];
    keyList.forEach(key => { if(key in source) listed.push(source[key]); });
    return listed;
}

function locate(collection: unknown, identity: unknown, maxDepth: number | null = null){
    function _locate(collection: unknown, identity: unknown, path = '', maxDepth: number | null, currentDepth: number): string | false {
        if(isIterable(identity))
        if(sameType(collection,identity))
        if(containsKeys(collection,Object.keys(identity as Keyed))){
            const trimmed = trim(collection,Object.keys(identity as Keyed));
            if(identical(trimmed,identity)) return path;
        }
        if(identical(collection,identity)) return path;
        var result: string | false = false;
        if(maxDepth!==null)if(currentDepth>=maxDepth) return result;

        if(isIterable(collection))
        for(var i = 0, keys = Object.keys(collection as Keyed), l = keys.length; i < l; i++ ){
            const
                key = keys[i], subcollection = (collection as Keyed)[key],
                res = _locate(subcollection,identity,key,maxDepth,currentDepth + 1);
            if(res) { path = path === '' ? path : path + '.'; result = path + res; break; }
        }
        return result;
    }
    return _locate(collection, identity,'', maxDepth,0);
}

const err = {
    getCaller: (skip = 1): string => {
        // A somewhat hacky solution that will yield different results in different JS engines. 
        // Since we only call this function when an error will actually be thrown we typically don't 
        // rally mind the performance impact this might have if called too often.
        // Lucky for us we use nodeJS and thus only V8.
        const stackTrace = (new Error()).stack as string;
        var callerName = stackTrace.replace(/^Error\s+/, '');
        callerName = callerName.split("\n")[skip];
        callerName = callerName.replace(/^\s+at Object./, '').replace(/^\s+at /, '').replace(/ \(.+\)$/, '')
        return callerName;
    },

    throwError: (fxName = 'unknown function', paramName = 'unknown parameter', expectation = 'to be defined'): never => {
        throw ['@', fxName, '(): Expected parameter \'', paramName, '\' ', expectation].join('');
    },

    isUndefined: (paramName = '<unknown parameter>', param?: unknown): void => {
        if (([null, undefined] as unknown[]).indexOf(param) > -1) err.throwError(err.getCaller(2), paramName);
    },

    isFalsy: (paramName = '<unknown parameter>', param?: unknown): void => {
        if (!param) err.throwError(err.getCaller(2), paramName);
    },

    isNoneOf: (paramName = '<unknown parameter>', param?: unknown, contains: unknown[] = []): void => {
        if (contains.indexOf(param) === -1) err.throwError(err.getCaller(2), paramName, 'to be any of' + JSON.stringify(contains));
    },

    isAnyOf: (paramName = '<unknown parameter>', param?: unknown, contains: unknown[] = []): void => {
        if (contains.indexOf(param) > -1) err.throwError(err.getCaller(2), paramName, 'not to be any of' + JSON.stringify(contains));
    },

    isNotType: (paramName = '<unknown parameter>', param?: unknown, type = ''): void => {
        if (getType(param) !== type.toLowerCase()) err.throwError(err.getCaller(2), paramName, 'to be type ' + type.toLowerCase());
    },

    isAnyTypeOf: (paramName = '<unknown parameter>', param?: unknown, types: string[] = []): void => {
        types.forEach(type => {
            if (getType(param) === type) err.throwError(err.getCaller(2), paramName, 'not to be type of ' + type.toLowerCase());
        });
    },

    missingKey: (paramName = '<unknown parameter>', param?: unknown, keyName = ''): void => {
        err.isUndefined(paramName, param);
        if (Object.keys(param as object).indexOf(keyName) === -1) err.throwError(err.getCaller(2), paramName, 'to contain \'' + keyName + '\' key');
    },

    missingAnyKeys: (paramName = '<unknown parameter>', param?: unknown, keyNames = ['']): void => {
        err.isUndefined(paramName, param);
        const keyList = Object.keys(param as object);
        keyNames.forEach(keyName => {
            if (keyList.indexOf(keyName) === -1) err.throwError(err.getCaller(2), paramName, 'to contain \'' + keyName + '\' key');
        });
    },

    containsUndefined: (paramName = '<unknown parameter>', param?: unknown): void => {
        [undefined, null].forEach(value => {
            const location = locate(param, value);
            if (location) err.throwError(err.getCaller(2), paramName, 'not to contain \'' + JSON.stringify(value) + '\' at ' + location);
        });
    },

    isInvalidPath: (paramName = '<unknown parameter>', param?: unknown): void => {
        err.isUndefined(paramName, param);
        err.isNotType(paramName, param, 'string');
        err.isAnyOf(paramName, param, ['', '/']);
        ('.$[]#'.split as () => string[])().forEach(invalidChar => {
            if ((param as string).indexOf(invalidChar) > -1) err.throwError(err.getCaller(2), paramName, 'not to contain invalid character \'' + invalidChar + '\'');
        });
        if ((param as string).match(/\/{2,}/g)) err.throwError(err.getCaller(2), paramName, 'not to contain consecutive forward slash characters');
    },

    isInvalidWriteData: (paramName = '<unknown parameter>', param?: unknown): void => {
        err.isUndefined(paramName, param);
        err.containsUndefined(paramName, param);
    }

};

export default err;